import { db, json, adminFrom, emailShell } from './lib.mjs'
// Admin-only: email every newsletter subscriber (sent in batches through Resend).
export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  const sb = db()
  if (!(await adminFrom(req, sb))) return json({ error: 'Admins only.' }, 403)
  if (!process.env.RESEND_API_KEY) return json({ error: 'Email sending is not set up yet. Add RESEND_API_KEY in Vercel first.' }, 503)
  const { subject, body, test } = await req.json().catch(() => ({}))
  if (!subject?.trim() || !body?.trim()) return json({ error: 'Add a subject and a message.' }, 400)
  const html = String(body).split(/\n{2,}/).map((p) => `<p>${p.replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c])).replace(/\n/g, '<br>').replace(/(https?:\/\/\S+)/g, '<a href="$1">$1</a>')}</p>`).join('')
  let list
  if (test) list = [test]
  else { const { data } = await sb.from('newsletter_subscribers').select('email'); list = (data || []).map((r) => r.email) }
  const from = process.env.EMAIL_FROM || 'Eminent Digital Shop <onboarding@resend.dev>'
  let sent = 0, failed = 0
  for (let i = 0; i < list.length; i += 100) {
    const batch = list.slice(i, i + 100).map((to) => ({ from, to, subject, html: emailShell(html, to) }))
    const r = await fetch('https://api.resend.com/emails/batch', { method: 'POST', headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' }, body: JSON.stringify(batch) })
    r.ok ? (sent += batch.length) : (failed += batch.length)
  }
  return json({ sent, failed })
}
