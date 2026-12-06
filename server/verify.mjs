import { db, json, fulfill } from './lib.mjs'
export default async (req) => {
  const q = new URL(req.url).searchParams, ref = q.get('tx_ref') || '', tid = q.get('transaction_id')
  const sb = db()
  const { data: pay } = await sb.from('payments').select('order_id').eq('reference', ref).maybeSingle()
  if (!pay) return json({ status: 'not_found' }, 404)
  const { data: o } = await sb.from('orders').select('*').eq('id', pay.order_id).single()
  if (o.status === 'pending' && tid && process.env.FLW_SECRET_KEY) {
    const r = await fetch(`https://api.flutterwave.com/v3/transactions/${encodeURIComponent(tid)}/verify`, { headers: { Authorization: `Bearer ${process.env.FLW_SECRET_KEY}` } })
    const d = (await r.json().catch(() => ({})))?.data
    if (d?.status === 'successful' && d.tx_ref === ref && d.currency === (o.currency || 'NGN') && d.amount >= o.total_kobo / 100) { await fulfill(sb, o.id, { channel: d.payment_type, raw: d }); o.status = 'paid' }
  }
  if (o.status !== 'paid') return json({ status: o.status })
  const { data: items } = await sb.from('order_items').select('title_snapshot,download_token').eq('order_id', o.id)
  return json({ status: 'paid', order_number: o.order_number, items })
}
