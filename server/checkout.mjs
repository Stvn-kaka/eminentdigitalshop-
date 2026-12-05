import { db, json, fulfill, siteUrl } from './lib.mjs'
export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  const { email, name, ids } = await req.json()
  if (!/^\S+@\S+\.\S+$/.test(email || '') || !ids?.length) return json({ error: 'Please enter a valid email.' }, 400)
  const sb = db()
  const { data: prods } = await sb.from('products').select('id,title,price_kobo').in('id', ids).eq('status', 'published')
  if (!prods?.length) return json({ error: 'Products not found.' }, 400)
  const total = prods.reduce((s, p) => s + p.price_kobo, 0) // prices always come from the database, never the browser
  const { data: order, error } = await sb.from('orders').insert({ email: email.toLowerCase(), full_name: name || null, subtotal_kobo: total, total_kobo: total }).select().single()
  if (error) return json({ error: 'Could not create your order.' }, 500)
  await sb.from('order_items').insert(prods.map((p) => ({ order_id: order.id, product_id: p.id, title_snapshot: p.title, price_kobo_snapshot: p.price_kobo })))
  const ref = `EDS-${order.id.slice(0, 8)}-${Date.now()}`
  await sb.from('payments').insert({ order_id: order.id, reference: ref, amount_kobo: total })
  const site = siteUrl(req)
  if (total === 0) { await fulfill(sb, order.id); return json({ link: `${site}/order/success?tx_ref=${ref}` }) }
  if (!process.env.FLW_SECRET_KEY) return json({ error: 'Payments are not switched on yet.' }, 503)
  const r = await fetch('https://api.flutterwave.com/v3/payments', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.FLW_SECRET_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ tx_ref: ref, amount: total / 100, currency: 'NGN', redirect_url: `${site}/order/success`, customer: { email, name: name || email }, customizations: { title: 'Eminent Digital Shop', logo: `${site}/logo.jpg` } }),
  })
  const j = await r.json().catch(() => ({}))
  return j?.data?.link ? json({ link: j.data.link }) : json({ error: 'Payment provider error. Please try again.' }, 502)
}
