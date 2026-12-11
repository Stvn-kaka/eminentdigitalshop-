import { db, json, siteUrl, emailShell, emailButton, fromAddress, logEvent } from './lib.mjs'
// Library sign-in email, sent by us (not Supabase): branded, one button that links to our own domain.
// for when the link opens in a different browser/app. Only sent to emails that have bought something.
export default async (req) => { try { return await run(req) } catch (e) { console.error('[signin]', e); await logEvent(null, 'error', 'signin', 'Library sign-in crashed', { error: String(e?.message || e) }); return json({ error: 'server', detail: `Server: ${e?.message || e}` }, 500) } }
async function run(req) {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  const { email: raw } = await req.json().catch(() => ({}))
  const email = String(raw || '').trim().toLowerCase()
  if (!/^\S+@\S+\.\S+$/.test(email)) return json({ error: 'invalid_email' }, 400)
  if (!process.env.RESEND_API_KEY) { await logEvent(null, 'error', 'signin', 'Sign-in emails cannot be sent: RESEND_API_KEY is missing on Vercel', null, null, 60); return json({ error: 'email_not_configured' }, 503) }
  const sb = db()
  const { data: bought } = await sb.from('orders').select('id').eq('email', email).eq('status', 'paid').limit(1)
  if (!bought?.length) return json({ ok: true }) // same answer either way, so nobody can probe who bought
  let { data, error } = await sb.auth.admin.generateLink({ type: 'magiclink', email })
  if (error && /not.*found|no user/i.test(error.message)) {
    await sb.auth.admin.createUser({ email, email_confirm: true })
    ;({ data, error } = await sb.auth.admin.generateLink({ type: 'magiclink', email }))
  }
  if (error || !data?.properties?.hashed_token) { console.error('[signin]', error?.message); await logEvent(sb, 'error', 'signin', `Could not create a sign-in code for ${email}`, { error: error?.message }); return json({ error: 'link_failed', detail: `Sign-in link: ${error?.message || 'no link returned'}` }, 500) }
  const site = siteUrl(req), p = data.properties
  const link = `${site}/library?token_hash=${encodeURIComponent(p.hashed_token)}&type=email`
  const otp = p.email_otp || ''
  // The code goes in the subject too: people can read it from the notification and iPhones offer to fill it in.
  const code = otp ? `<p style="margin:22px 0 4px;color:#4a5a49">Using the EDS Library app? Type this code:</p><p style="margin:0;font-size:32px;letter-spacing:8px;font-weight:bold;color:#022B09">${otp}</p>` : ''
  const html = emailShell(`<h1 style="margin:0 0 6px;font-size:24px;color:#06520F">Your library is ready</h1><p style="margin:0">Tap the button to open your books and courses.</p>
    ${emailButton(link, 'Open my library')}${code}
    <p style="margin-top:24px;font-size:13px;color:#6b7a6a">The button and code work once and expire in 1 hour. Didn't ask for this? You can ignore this email.</p>`)
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: fromAddress(), to: email, subject: otp ? `${otp} is your EDS Library code` : 'Your EDS Library sign-in link', html }),
  })
  if (!r.ok) {
    const t = (await r.text()).slice(0, 300); console.error('[signin] resend', r.status, t)
    let m = t; try { m = JSON.parse(t).message || t } catch {}
    await logEvent(sb, 'error', 'signin', `Sign-in email to ${email} could not be sent`, { error: `Resend ${r.status}: ${m}` })
    return json({ error: 'send_failed', detail: `Email (Resend ${r.status}): ${m}` }, 502)
  }
  return json({ ok: true, len: otp.length || 6 })
}
