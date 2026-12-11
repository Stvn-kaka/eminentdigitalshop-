import { db, settle, logEvent } from './lib.mjs'
const ok = () => new Response('ok')
export default async (req) => {
  if (!process.env.FLW_SECRET_HASH || req.headers.get('verif-hash') !== process.env.FLW_SECRET_HASH) {
    console.error('[webhook] bad or missing verif-hash')
    await logEvent(null, 'error', 'webhook', !process.env.FLW_SECRET_HASH ? 'Flutterwave notification ignored: FLW_SECRET_HASH is not set on Vercel' : "Flutterwave notification rejected: the secret hash doesn't match Vercel's FLW_SECRET_HASH", { got_hash: !!req.headers.get('verif-hash') }, null, 60)
    return new Response('unauthorized', { status: 401 })
  }
  const ev = await req.json(), d = ev.data
  if (ev.event !== 'charge.completed' || !d?.tx_ref) return ok()
  const sb = db()
  await sb.from('ops_settings').upsert({ key: 'webhook_last', value: new Date().toISOString() })
  const { data: pay } = await sb.from('payments').select('order_id').eq('reference', d.tx_ref).maybeSingle()
  if (!pay) return ok()
  const { data: o } = await sb.from('orders').select('id,status,total_kobo,currency').eq('id', pay.order_id).single()
  if (o.status === 'pending') await settle(sb, o, d.tx_ref, d.id)
  return ok()
}
