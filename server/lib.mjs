import { createClient } from '@supabase/supabase-js'
export const db = () => createClient(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)
export const siteUrl = (req) => process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : req ? new URL(req.url).origin : '')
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
  if (!process.env.RESEND_API_KEY) return false
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: fromAddress(), to, subject, html }),
  })
  if (!r.ok) console.error('[email]', r.status, (await r.text()).slice(0, 300))
  return r.ok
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
    const d = dm[i.product_id], links = []
    if (d === 'course') links.push(`<a href="${site}/library">Watch the course in your library</a> (sign in with this email)`)
    else {
      if (d !== 'download') links.push(`<a href="${site}/library">Read in your library</a> (sign in with this email)`)
      if (d !== 'reader') links.push(`<a href="${site}/download/${i.download_token}">Download</a>`)
    }
    return `<p><b>${i.title_snapshot}</b><br>${links.join(' &middot; ')}</p>`
  }).join('')
  return sendEmail(o.email, `Your order ${o.order_number} is ready`, emailShell(`<h2 style="color:#063a06">Thank you for your order!</h2>${list}<p>Keep this email: the links work any time.</p>`)).catch(() => false)
}
// Idempotent: only the first call for an order marks it paid and sends the email.
export async function fulfill(sb, orderId, meta = {}) {
  const now = new Date().toISOString()
  const { data: o } = await sb.from('orders').update({ status: 'paid', paid_at: now }).eq('id', orderId).eq('status', 'pending').select().maybeSingle()
  await sb.from('payments').update({ status: 'success', paid_at: now, channel: meta.channel || null, raw: meta.raw || null }).eq('order_id', orderId)
  if (!o) return
  await orderEmail(sb, o)
}

// Signed unsubscribe links without storing tokens: HMAC of the email with a server-only secret.
import { createHmac } from 'node:crypto'
export const unsubToken = (email) => createHmac('sha256', process.env.UNSUB_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || 'dev').update(String(email).toLowerCase()).digest('hex').slice(0, 32)
export const unsubUrl = (email) => `${siteUrl()}/unsubscribe?e=${encodeURIComponent(String(email).toLowerCase())}&t=${unsubToken(email)}`
export const emailShell = (body, email) => `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#10200f;line-height:1.6">${body}${email ? `<p style="margin-top:32px;font-size:12px;color:#666">You get this because you subscribed at ${siteUrl()}. <a href="${unsubUrl(email)}">Unsubscribe</a></p>` : ''}</div>`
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
  if (!key) return 'pending'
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
  await sb.from('payments').update({ ...(failed ? { status: 'failed' } : {}), raw: { stage: tid ? 'verify' : 'lookup', detail, at: new Date().toISOString() } }).eq('order_id', order.id)
  return failed ? 'failed' : 'pending'
}
