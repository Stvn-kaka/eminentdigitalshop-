import { db, json, siteUrl, emailShell } from './lib.mjs'
// Library sign-in email, sent by us (not Supabase): branded, links to our own domain, plus a 6-digit code
// for when the link opens in a different browser/app. Only sent to emails that have bought something.
export default async (req) => { try { return await run(req) } catch (e) { console.error('[signin]', e); return json({ error: 'server', detail: `Server: ${e?.message || e}` }, 500) } }
async function run(req) {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  const { email: raw } = await req.json().catch(() => ({}))
  const email = String(raw || '').trim().toLowerCase()
  if (!/^\S+@\S+\.\S+$/.test(email)) return json({ error: 'invalid_email' }, 400)
  if (!process.env.RESEND_API_KEY) return json({ error: 'email_not_configured' }, 503)
  const sb = db()
  const { data: bought } = await sb.from('orders').select('id').eq('email', email).eq('status', 'paid').limit(1)
  if (!bought?.length) return json({ ok: true }) // same answer either way, so nobody can probe who bought
  let { data, error } = await sb.auth.admin.generateLink({ type: 'magiclink', email })
  if (error && /not.*found|no user/i.test(error.message)) {
    await sb.auth.admin.createUser({ email, email_confirm: true })
    ;({ data, error } = await sb.auth.admin.generateLink({ type: 'magiclink', email }))
  }
  if (error || !data?.properties?.hashed_token) { console.error('[signin]', error?.message); return json({ error: 'link_failed', detail: `Sign-in link: ${error?.message || 'no link returned'}` }, 500) }
  const site = siteUrl(req), p = data.properties
  const link = `${site}/library?token_hash=${encodeURIComponent(p.hashed_token)}&type=email`
  const code = p.email_otp ? `<p style="margin-top:20px">Or enter this code on the sign-in page:</p><p style="font-size:28px;letter-spacing:6px;font-weight:bold;margin:4px 0">${p.email_otp}</p>` : ''
  const html = emailShell(`<h2 style="color:#063a06">Your library is ready</h2><p>Tap the button to open your books.</p>
    <p><a href="${link}" style="display:inline-block;background:#063a06;color:#fff;padding:14px 26px;border-radius:999px;text-decoration:none;font-weight:bold">Open my library</a></p>${code}
    <p style="font-size:13px;color:#666;margin-top:24px">This link and code work once and expire in 1 hour. Didn't ask for this? You can ignore it.</p>`)
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: process.env.EMAIL_FROM || 'Eminent Digital Shop <onboarding@resend.dev>', to: email, subject: 'Your sign-in link for My Library', html }),
  })
  if (!r.ok) {
    const t = (await r.text()).slice(0, 300); console.error('[signin] resend', r.status, t)
    let m = t; try { m = JSON.parse(t).message || t } catch {}
    return json({ error: 'send_failed', detail: `Email (Resend ${r.status}): ${m}` }, 502)
  }
  return json({ ok: true })
}
