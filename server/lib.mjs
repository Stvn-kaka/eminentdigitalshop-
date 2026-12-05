import { createClient } from '@supabase/supabase-js'
export const db = () => createClient(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)
export const siteUrl = (req) => process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : req ? new URL(req.url).origin : '')
export const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } })
export async function sendEmail(to, subject, html) {
  if (!process.env.RESEND_API_KEY) return
  await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: process.env.EMAIL_FROM || 'Eminent Digital Shop <onboarding@resend.dev>', to, subject, html }),
  })
}
// Idempotent: only the first call for an order marks it paid and sends the email.
export async function fulfill(sb, orderId, meta = {}) {
  const now = new Date().toISOString()
  const { data: o } = await sb.from('orders').update({ status: 'paid', paid_at: now }).eq('id', orderId).eq('status', 'pending').select().maybeSingle()
  await sb.from('payments').update({ status: 'success', paid_at: now, channel: meta.channel || null, raw: meta.raw || null }).eq('order_id', orderId)
  if (!o) return
  const { data: items } = await sb.from('order_items').select('title_snapshot,download_token').eq('order_id', orderId)
  const site = siteUrl()
  const list = items.map((i) => `<p><b>${i.title_snapshot}</b><br><a href="${site}/download/${i.download_token}">Download</a></p>`).join('')
  await sendEmail(o.email, `Your order ${o.order_number} is ready`, `<h2>Thank you for your order!</h2>${list}<p>Keep this email: the links work any time.</p>`).catch(() => {})
}
