import { db, json, settle, deliveryOf } from './lib.mjs'
export default async (req) => {
  const q = new URL(req.url).searchParams, ref = q.get('tx_ref') || '', tid = q.get('transaction_id')
  const sb = db()
  const { data: pay } = await sb.from('payments').select('order_id').eq('reference', ref).maybeSingle()
  if (!pay) return json({ status: 'not_found' }, 404)
  const { data: o } = await sb.from('orders').select('*').eq('id', pay.order_id).single()
  if (o.status === 'pending') {
    const st = q.get('status')
    if (st === 'cancelled') { await sb.from('payments').update({ raw: { stage: 'return', status: st, at: new Date().toISOString() } }).eq('order_id', o.id); return json({ status: 'cancelled' }) }
    // With or without a transaction id, ask Flutterwave directly.
    const r = await settle(sb, o, ref, tid)
    if (r === 'paid') o.status = 'paid'
    else return json({ status: r, reason: null })
  }
  if (o.status !== 'paid') return json({ status: o.status })
  const { data: rows } = await sb.from('order_items').select('product_id,title_snapshot,download_token').eq('order_id', o.id)
  const dm = await deliveryOf(sb, rows.map((i) => i.product_id))
  // Never hand out a download token for read-online-only products.
  const items = rows.map((i) => ({ title_snapshot: i.title_snapshot, delivery: dm[i.product_id], download_token: ['reader', 'course'].includes(dm[i.product_id]) ? null : i.download_token, key: i.product_id }))
  return json({ status: 'paid', order_number: o.order_number, email: o.email, items })
}
