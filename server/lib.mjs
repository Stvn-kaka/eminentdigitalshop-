import { createClient } from '@supabase/supabase-js'
export const db = () => createClient(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)
export const siteUrl = (req) => process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : req ? new URL(req.url).origin : '')
// System log for the admin's System page. Never throws (logging must not break a sale).
// dedupe: skip if the same message was already logged within this many minutes (stops repeats from the 2-minute checker).
export async function logEvent(sb, level, area, message, detail = null, order_number = null, dedupe = 0) {
  try {
    sb ||= db()
    if (dedupe) {
      const { data } = await sb.from('ops_events').select('id').eq('area', area).eq('message', message).gte('at', new Date(Date.now() - dedupe * 60000).toISOString()).limit(1)
      if (data?.length) return
    }
    await sb.from('ops_events').insert({ level, area, message: String(message).slice(0, 500), detail, order_number })
  } catch (e) { console.error('[log]', e?.message) }
}
export const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } })
// Sender address for every email. Cleans up EMAIL_FROM as typed into Vercel (stray quotes, backticks,
// spaces, a bare address or a name without <...>) and falls back to the shop's own address.
export function fromAddress() {
  const raw = String(process.env.EMAIL_FROM || '').trim().replace(/^["'`\s]+|["'`\s]+$/g, '')
  const email = (raw.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/) || [])[0] || 'orders@eminentdigitalshop.store'
  // Keep only plain name characters; drop stray punctuation like a trailing full stop.
  const name = raw.replace(/<[^>]*>/g, '').replace(email, '').replace(/[^\p{L}\p{N} &'-]/gu, ' ').replace(/\s+/g, ' ').trim() || 'Eminent Digital Shop'
  return `${name} <${email}>`
}
export async function sendEmail(to, subject, html) {
  if (!process.env.RESEND_API_KEY) return { ok: false, error: 'Email is not set up (RESEND_API_KEY missing on Vercel)' }
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: fromAddress(), to, subject, html }),
    })
    const t = await r.text(); let b = {}; try { b = JSON.parse(t) } catch {}
    if (!r.ok) { console.error('[email]', r.status, t.slice(0, 300)); return { ok: false, error: `Resend ${r.status}: ${b.message || t.slice(0, 200)}` } }
    return { ok: true, id: b.id }
  } catch (e) { return { ok: false, error: `Network: ${e?.message || e}` } }
}
// How each product is delivered: 'download', 'reader' (read online only) or 'both'.
// Falls back to 'download' if the delivery column has not been added yet, so nothing breaks.
export async function deliveryOf(sb, ids) {
  const { data, error } = await sb.from('products').select('id,delivery').in('id', ids)
  const m = Object.fromEntries(ids.map((id) => [id, 'download']))
  if (!error) for (const r of data || []) m[r.id] = r.delivery || 'download'
  return m
}
// The "your order is ready" email. Also used by the admin's "Resend email" button.
export async function orderEmail(sb, o) {
  const { data: items } = await sb.from('order_items').select('product_id,title_snapshot,download_token').eq('order_id', o.id)
  const site = siteUrl()
  const dm = await deliveryOf(sb, (items || []).map((i) => i.product_id))
  const list = (items || []).map((i) => {
    const d = dm[i.product_id]
    const btns = d === 'course' ? [emailButton(`${site}/library`, 'Watch the course')]
      : [d !== 'download' && emailButton(`${site}/library`, 'Read in my library'), d !== 'reader' && emailButton(`${site}/download/${i.download_token}`, 'Download')].filter(Boolean)
    return `<div style="border:1px solid #e3ebe2;border-radius:12px;padding:16px 18px;margin:14px 0"><p style="margin:0;font-weight:bold;font-size:17px">${i.title_snapshot}</p>${btns.join('')}</div>`
  }).join('')
  const res = await sendEmail(o.email, `Your order ${o.order_number} is ready`, emailShell(`<h1 style="margin:0 0 6px;font-size:24px;color:#06520F">Thank you for your order!</h1><p style="margin:0;color:#4a5a49">Order ${o.order_number}</p>${list}<p style="font-size:14px;color:#4a5a49">To read or watch online, sign in to your library with <b>${o.email}</b>. Keep this email: the links work any time.</p>`))
  if (res.ok) await logEvent(sb, 'info', 'email', `Order email sent to ${o.email}`, { resend_id: res.id, to: o.email }, o.order_number)
  else await logEvent(sb, 'error', 'email', `Order email to ${o.email} could not be sent`, { error: res.error, to: o.email }, o.order_number)
  return res
}
// Idempotent: only the first call for an order marks it paid and sends the email.
export async function fulfill(sb, orderId, meta = {}) {
  const now = new Date().toISOString()
  const { data: o } = await sb.from('orders').update({ status: 'paid', paid_at: now }).eq('id', orderId).eq('status', 'pending').select().maybeSingle()
  await sb.from('payments').update({ status: 'success', paid_at: now, channel: meta.channel || null, raw: meta.raw || null }).eq('order_id', orderId)
  if (!o) return
  await logEvent(sb, 'info', 'payment', meta.channel === 'manual' ? `Order marked as paid by an admin` : `Payment received (${meta.channel || 'Flutterwave'})`, { channel: meta.channel || null, amount: o.total_kobo / 100, currency: o.currency }, o.order_number)
  await orderEmail(sb, o)
}

// Signed unsubscribe links without storing tokens: HMAC of the email with a server-only secret.
import { createHmac } from 'node:crypto'
export const unsubToken = (email) => createHmac('sha256', process.env.UNSUB_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || 'dev').update(String(email).toLowerCase()).digest('hex').slice(0, 32)
export const unsubUrl = (email) => `${siteUrl()}/unsubscribe?e=${encodeURIComponent(String(email).toLowerCase())}&t=${unsubToken(email)}`
// Branded email layout (brand sheet: Eminent Green #06520F, Eminent Red #E60000, Deep Forest #022B09).
// Tables + inline styles so it looks right in Gmail, Outlook and Apple Mail. Logo is a hosted PNG (email apps don't show SVG).
export const EMAIL_GREEN = '#06520F'
export const emailButton = (href, label) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:18px 0"><tr><td style="border-radius:999px;background:${EMAIL_GREEN}"><a href="${href}" style="display:inline-block;padding:14px 28px;font-family:Arial,Helvetica,sans-serif;font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:999px">${label}</a></td></tr></table>`
export const emailShell = (body, email) => {
  const site = siteUrl()
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light"></head>
<body style="margin:0;padding:0;background:#f3f6f2">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f3f6f2"><tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">
    <tr><td style="height:6px;background:${EMAIL_GREEN};font-size:0;line-height:0">&nbsp;</td></tr>
    <tr><td align="left" style="padding:28px 32px 8px"><a href="${site}" style="text-decoration:none"><img src="${site}/brand/logo-email.png" width="200" height="42" alt="Eminent Digital Shop" style="display:block;border:0;width:200px;height:auto;max-width:100%"></a></td></tr>
    <tr><td style="padding:8px 32px 28px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#10200f">${body}</td></tr>
    <tr><td style="padding:20px 32px;background:#022B09;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#cfe3cf">
      <a href="${site}" style="color:#ffffff;font-weight:bold;text-decoration:none">eminentdigitalshop.store</a><br>Books, courses and templates to grow your money and business.
      <br><span style="color:#8fb38f">Powered by DevLaunch</span>
      ${email ? `<br><br>You get this because you subscribed at ${site.replace(/^https?:\/\//, '')}. <a href="${unsubUrl(email)}" style="color:#ffffff">Unsubscribe</a>` : ''}
    </td></tr>
  </table>
</td></tr></table></body></html>`
}
// Is this request from a signed-in admin? Returns the user or null.
export async function adminFrom(req, sb) {
  const a = req.headers.get('authorization') || ''
  if (!a.startsWith('Bearer ')) return null
  const { data } = await sb.auth.getUser(a.slice(7))
  if (!data?.user) return null
  const { data: r } = await sb.from('user_roles').select('role').eq('user_id', data.user.id).eq('role', 'admin').maybeSingle()
  return r ? data.user : null
}

// Ask Flutterwave about an order's payment. Uses the transaction id when we have it,
// otherwise looks it up by our own reference (works even if the buyer never came back to the site).
// If it's a confirmed, correct payment, the order is fulfilled. Returns 'paid', 'failed' or 'pending'.
export async function settle(sb, order, ref, tid) {
  const key = (process.env.FLW_SECRET_KEY || '').trim()
  if (!key) { await logEvent(sb, 'error', 'payment', 'Payments cannot be checked: FLW_SECRET_KEY is missing on Vercel', null, null, 60); return 'pending' }
  const url = tid ? `https://api.flutterwave.com/v3/transactions/${encodeURIComponent(tid)}/verify`
    : `https://api.flutterwave.com/v3/transactions/verify_by_reference?tx_ref=${encodeURIComponent(ref)}`
  const r = await fetch(url, { headers: { Authorization: `Bearer ${key}` } }).catch(() => null)
  if (!r) return 'pending'
  const body = await r.json().catch(() => ({})), d = body?.data
  const want = { ref, currency: order.currency || 'NGN', amount: order.total_kobo / 100 }
  if (d?.status === 'successful' && d.tx_ref === ref && d.currency === want.currency && d.amount >= want.amount) {
    await fulfill(sb, order.id, { channel: d.payment_type, raw: d })
    return 'paid'
  }
  if (r.status === 404 || (!d && /no transaction/i.test(body?.message || ''))) return 'pending' // buyer hasn't paid yet
  const detail = { http: r.status, message: body?.message, status: d?.status, reason: d?.processor_response, type: d?.payment_type, tx_ref: d?.tx_ref, currency: d?.currency, amount: d?.amount, want }
  const failed = d?.status === 'failed' && d.tx_ref === ref
  const { data: was } = await sb.from('payments').select('status,order_id,orders(order_number,email)').eq('order_id', order.id).maybeSingle()
  await sb.from('payments').update({ ...(failed ? { status: 'failed' } : {}), raw: { stage: tid ? 'verify' : 'lookup', detail, at: new Date().toISOString() } }).eq('order_id', order.id)
  const num = was?.orders?.order_number
  if (failed && was?.status !== 'failed') await logEvent(sb, 'warn', 'payment', `Customer's payment failed${detail.reason ? `: ${detail.reason}` : ''}`, { ...detail, email: was?.orders?.email }, num)
  if (r.status === 401 || r.status === 403) await logEvent(sb, 'error', 'payment', 'Flutterwave rejected our secret key, so payments cannot be confirmed', { http: r.status, message: body?.message }, null, 60)
  return failed ? 'failed' : 'pending'
}
