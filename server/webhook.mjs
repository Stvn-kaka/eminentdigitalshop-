import { db, fulfill } from './lib.mjs'
const ok = () => new Response('ok')
export default async (req) => {
  if (!process.env.FLW_SECRET_HASH || req.headers.get('verif-hash') !== process.env.FLW_SECRET_HASH) return new Response('unauthorized', { status: 401 })
  const ev = await req.json(), d = ev.data
  if (ev.event !== 'charge.completed' || d?.status !== 'successful') return ok()
  const sb = db()
  const { data: pay } = await sb.from('payments').select('order_id').eq('reference', d.tx_ref).maybeSingle()
  if (!pay) return ok()
  const r = await fetch(`https://api.flutterwave.com/v3/transactions/${d.id}/verify`, { headers: { Authorization: `Bearer ${process.env.FLW_SECRET_KEY}` } })
  const v = (await r.json().catch(() => ({})))?.data
  const { data: o } = await sb.from('orders').select('total_kobo,currency').eq('id', pay.order_id).single()
  if (v?.status === 'successful' && v.tx_ref === d.tx_ref && v.currency === (o.currency || 'NGN') && v.amount >= o.total_kobo / 100) await fulfill(sb, pay.order_id, { channel: v.payment_type, raw: v })
  return ok()
}
