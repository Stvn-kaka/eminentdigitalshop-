import { db, json, fulfill, deliveryOf } from './lib.mjs'
export default async (req) => {
  const q = new URL(req.url).searchParams, ref = q.get('tx_ref') || '', tid = q.get('transaction_id')
  const sb = db()
  const { data: pay } = await sb.from('payments').select('order_id').eq('reference', ref).maybeSingle()
  if (!pay) return json({ status: 'not_found' }, 404)
  const { data: o } = await sb.from('orders').select('*').eq('id', pay.order_id).single()
  if (o.status === 'pending' && tid && process.env.FLW_SECRET_KEY) {
    const r = await fetch(`https://api.flutterwave.com/v3/transactions/${encodeURIComponent(tid)}/verify`, { headers: { Authorization: `Bearer ${process.env.FLW_SECRET_KEY}` } })
    const body = await r.json().catch(() => ({})), d = body?.data
    if (d?.status === 'successful' && d.tx_ref === ref && d.currency === (o.currency || 'NGN') && d.amount >= o.total_kobo / 100) { await fulfill(sb, o.id, { channel: d.payment_type, raw: d }); o.status = 'paid' }
    else {
      // Keep Flutterwave's answer so a stuck order can be diagnosed.
      const detail = { http: r.status, message: body?.message, status: d?.status, tx_ref: d?.tx_ref, currency: d?.currency, amount: d?.amount, want: { ref, currency: o.currency || 'NGN', amount: o.total_kobo / 100 } }
      console.error('[verify]', JSON.stringify(detail))
      await sb.from('payments').update({ raw: { stage: 'verify', detail, at: new Date().toISOString() } }).eq('order_id', o.id)
    }
  } else if (o.status === 'pending') {
    // Came back without a transaction id: usually cancelled on the payment page.
    const st = q.get('status')
    if (st) await sb.from('payments').update({ raw: { stage: 'return', status: st, at: new Date().toISOString() } }).eq('order_id', o.id)
  }
  if (o.status !== 'paid') return json({ status: o.status })
  const { data: rows } = await sb.from('order_items').select('product_id,title_snapshot,download_token').eq('order_id', o.id)
  const dm = await deliveryOf(sb, rows.map((i) => i.product_id))
  // Never hand out a download token for read-online-only products.
  const items = rows.map((i) => ({ title_snapshot: i.title_snapshot, delivery: dm[i.product_id], download_token: dm[i.product_id] === 'reader' ? null : i.download_token, key: i.product_id }))
  return json({ status: 'paid', order_number: o.order_number, email: o.email, items })
}
