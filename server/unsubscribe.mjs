import { db, json, unsubToken } from './lib.mjs'
export default async (req) => {
  const q = new URL(req.url).searchParams, e = (q.get('e') || '').toLowerCase(), t = q.get('t') || ''
  if (!e || t !== unsubToken(e)) return json({ error: 'This unsubscribe link is not valid.' }, 400)
  await db().from('newsletter_subscribers').delete().eq('email', e)
  return json({ ok: true })
}
