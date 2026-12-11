import { db, json, sendEmail, emailShell, siteUrl, logEvent } from './lib.mjs'
// Newsletter sign-up: saves the email and sends a short welcome (if email sending is set up).
export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  const { email } = await req.json().catch(() => ({}))
  const e = String(email || '').trim().toLowerCase()
  if (!/^\S+@\S+\.\S+$/.test(e)) return json({ error: 'Please enter a valid email.' }, 400)
  const sb = db()
  const { error } = await sb.from('newsletter_subscribers').insert({ email: e })
  if (error && error.code !== '23505') return json({ error: 'Could not subscribe. Please try again.' }, 500)
  if (!error) { const r = await sendEmail(e, 'Welcome! You are on the list', emailShell(`<h1 style="margin:0 0 6px;font-size:24px;color:#06520F">Thanks for subscribing</h1><p>You'll be the first to hear about new books and occasional discounts. No spam, ever.</p><p><a href="${siteUrl()}/shop">Browse the shop</a></p>`, e)).catch(() => {}); if (!r.ok) await logEvent(sb, 'warn', 'email', `Welcome email to ${e} could not be sent`, { error: r.error }) }
  return json({ ok: true, already: !!error })
}
