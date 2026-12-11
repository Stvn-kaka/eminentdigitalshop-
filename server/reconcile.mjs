import { db, json, settle, logEvent } from './lib.mjs'
// Safety net, called every 2 minutes by Supabase (pg_cron). Checks recent unpaid orders with Flutterwave
// and delivers any that were actually paid, so buyers get their products even if the redirect and webhook both fail.
export default async (req) => {
  const sb = db()
  const tok = req.headers.get('x-reconcile-token') || ''
  const { data: s } = await sb.from('app_secrets').select('value').eq('name', 'reconcile_token').maybeSingle()
  if (!s?.value || tok !== s.value) return json({ error: 'unauthorized' }, 401)
  const since = new Date(Date.now() - 3 * 864e5).toISOString()
  const { data: orders } = await sb.from('orders').select('id,currency,total_kobo,created_at,payments(reference)').eq('status', 'pending').gt('total_kobo', 0).gte('created_at', since).order('created_at', { ascending: false }).limit(40)
  const out = {}
  for (const o of orders || []) {
    const ref = o.payments?.[0]?.reference
    if (ref) out[ref] = await settle(sb, o, ref, null)
  }
  const paid = Object.values(out).filter((x) => x === 'paid').length
  await sb.from('ops_settings').upsert({ key: 'checker_last', value: new Date().toISOString() })
  if (paid) await logEvent(sb, 'info', 'checker', `Payment checker found ${paid} paid order${paid === 1 ? '' : 's'} that had not been confirmed, and delivered ${paid === 1 ? 'it' : 'them'}`)
  return json({ checked: Object.keys(out).length, paid })
}
