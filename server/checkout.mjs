import { db, json, fulfill, siteUrl } from './lib.mjs'
export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  const { email, name, ids } = await req.json()
  if (!/^\S+@\S+\.\S+$/.test(email || '') || !ids?.length) return json({ error: 'Please enter a valid email.' }, 400)
  const sb = db()
  const { data: prods } = await sb.from('products').select('id,title,price_kobo,price_usd_cents').in('id', ids).eq('status', 'published')
  if (!prods?.length) return json({ error: 'Products not found.' }, 400)
  // Prices always come from the database, never the browser. Nigeria pays in naira;
  // everyone else pays the USD price when every item has one. Amounts are in minor units (kobo or cents).
  const country = req.headers.get('x-vercel-ip-country') || ''
  const usd = country !== 'NG' && prods.every((p) => p.price_usd_cents != null)
  const currency = usd ? 'USD' : 'NGN'
  const priceOf = (p) => (usd ? p.price_usd_cents : p.price_kobo)
  const total = prods.reduce((s, p) => s + priceOf(p), 0)
  const { data: order, error } = await sb.from('orders').insert({ email: email.toLowerCase(), full_name: name || null, subtotal_kobo: total, total_kobo: total, currency }).select().single()
  if (error) return json({ error: 'Could not create your order.' }, 500)
  await sb.from('order_items').insert(prods.map((p) => ({ order_id: order.id, product_id: p.id, title_snapshot: p.title, price_kobo_snapshot: priceOf(p) })))
  const ref = `EDS-${order.id.slice(0, 8)}-${Date.now()}`
  await sb.from('payments').insert({ order_id: order.id, reference: ref, amount_kobo: total, currency })
  const site = siteUrl(req)
  if (total === 0) { await fulfill(sb, order.id); return json({ link: `${site}/order/success?tx_ref=${ref}` }) }
  if (!process.env.FLW_SECRET_KEY) return json({ error: 'Payments are not switched on yet.' }, 503)
  const pay = (amount, cur) => fetch('https://api.flutterwave.com/v3/payments', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.FLW_SECRET_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ tx_ref: ref, amount, currency: cur, redirect_url: `${site}/order/success`, customer: { email, name: name || email }, customizations: { title: 'Eminent Digital Shop', logo: `${site}/logo.jpg` } }),
  }).then((r) => r.json()).catch(() => ({}))
  let j = await pay(total / 100, currency)
  if (!j?.data?.link && usd) {
    // If the payment account can't take USD, fall back to the naira price.
    const ngn = prods.reduce((s, p) => s + p.price_kobo, 0)
    await sb.from('orders').update({ subtotal_kobo: ngn, total_kobo: ngn, currency: 'NGN' }).eq('id', order.id)
    await sb.from('payments').update({ amount_kobo: ngn, currency: 'NGN' }).eq('order_id', order.id)
    for (const p of prods) await sb.from('order_items').update({ price_kobo_snapshot: p.price_kobo }).eq('order_id', order.id).eq('product_id', p.id)
    j = await pay(ngn / 100, 'NGN')
  }
  return j?.data?.link ? json({ link: j.data.link }) : json({ error: 'Payment provider error. Please try again.' }, 502)
}
