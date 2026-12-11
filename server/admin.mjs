import { db, json, adminFrom, settle, fulfill, orderEmail, sendEmail, emailShell, fromAddress, logEvent, siteUrl } from './lib.mjs'
// Admin-only tools: order actions (check payment, resend email, mark paid, delete) and the System page
// (health checks, test email, email delivery status, run the payment checker now).
const who = (u) => u?.email || 'an admin'
export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  const sb = db()
  const user = await adminFrom(req, sb)
  if (!user) return json({ error: 'Please sign in as an admin.' }, 401)
  const body = await req.json().catch(() => ({}))
  const { action, order_id } = body

  // ---------- System page ----------
  if (action === 'health') return json({ checks: await health(sb), at: new Date().toISOString() })
  if (action === 'test_email') {
    const to = body.to || user.email
    const r = await sendEmail(to, 'Test email from your shop', emailShell('<h1 style="margin:0 0 6px;font-size:22px;color:#06520F">Email is working</h1><p>This is a test from the System page. If you can read this, customers are getting their emails too.</p>'))
    await logEvent(sb, r.ok ? 'info' : 'error', 'email', r.ok ? `Test email sent to ${to}` : `Test email to ${to} could not be sent`, r.ok ? { resend_id: r.id, to, by: who(user) } : { error: r.error, to, by: who(user) })
    return r.ok ? json({ message: `Test email sent to ${to}. Check the inbox (and spam) in a minute.`, id: r.id }) : json({ error: r.error }, 502)
  }
  if (action === 'email_status') {
    // Ask Resend what happened to an email: delivered, bounced, marked as spam…
    if (!body.id) return json({ error: 'No email id.' }, 400)
    const r = await fetch(`https://api.resend.com/emails/${encodeURIComponent(body.id)}`, { headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}` } }).catch(() => null)
    const b = r ? await r.json().catch(() => ({})) : {}
    if (!r?.ok) return json({ error: r?.status === 401 ? 'Your Resend key can only send, not read delivery status. Create a "Full access" key in Resend to see this.' : `Resend: ${b.message || 'could not check'}` }, 502)
    const plain = { delivered: 'Delivered to the inbox', sent: 'Sent, waiting for the inbox to accept it', bounced: 'Bounced: the address is wrong or the inbox refused it', complained: 'The customer marked it as spam', delivery_delayed: 'Delayed: the inbox is slow to accept it', opened: 'Delivered and opened', clicked: 'Delivered and a link was clicked', queued: 'Queued to send', scheduled: 'Scheduled' }
    return json({ status: b.last_event, message: plain[b.last_event] || `Status: ${b.last_event || 'unknown'}`, to: b.to, at: b.created_at })
  }
  if (action === 'run_checker') {
    const since = new Date(Date.now() - 3 * 864e5).toISOString()
    const { data: orders } = await sb.from('orders').select('id,currency,total_kobo,payments(reference)').eq('status', 'pending').gt('total_kobo', 0).gte('created_at', since).limit(40)
    let paid = 0
    for (const o of orders || []) { const ref = o.payments?.[0]?.reference; if (ref && (await settle(sb, o, ref, null)) === 'paid') paid++ }
    await sb.from('ops_settings').upsert({ key: 'checker_last', value: new Date().toISOString() })
    return json({ message: `Checked ${orders?.length || 0} unpaid order${orders?.length === 1 ? '' : 's'} from the last 3 days. ${paid ? `${paid} turned out to be paid and ${paid === 1 ? 'was' : 'were'} delivered.` : 'None had been paid.'}` })
  }

  // ---------- Orders ----------
  const { data: o } = await sb.from('orders').select('*').eq('id', order_id || '').maybeSingle()
  if (!o) return json({ error: 'Order not found.' }, 404)
  if (action === 'recheck') {
    if (o.status === 'paid') return json({ status: 'paid', message: 'This order is already paid.' })
    const { data: pay } = await sb.from('payments').select('reference').eq('order_id', o.id).maybeSingle()
    if (!pay?.reference) return json({ error: 'No payment reference on this order.' }, 400)
    const r = await settle(sb, o, pay.reference, null)
    return json({ status: r, message: r === 'paid' ? 'Payment confirmed. The order is now paid and the email has gone out.' : r === 'failed' ? 'Flutterwave says this payment failed.' : 'Flutterwave has no completed payment for this order yet.' })
  }
  if (action === 'resend') {
    if (o.status !== 'paid') return json({ error: 'Only paid orders have an email to resend.' }, 400)
    const r = await orderEmail(sb, o)
    return r.ok ? json({ message: `Email sent again to ${o.email}.`, id: r.id }) : json({ error: `The email could not be sent. ${r.error}` }, 502)
  }
  if (action === 'markpaid') {
    if (o.status === 'paid') return json({ message: 'This order is already paid.' })
    await fulfill(sb, o.id, { channel: 'manual' })
    await logEvent(sb, 'info', 'admin', `${who(user)} marked the order as paid by hand`, null, o.order_number)
    return json({ status: 'paid', message: 'Marked as paid. The buyer has been emailed their products.' })
  }
  if (action === 'delete') {
    // Removes the order with its items and payment record (for tests and duplicates).
    const { error } = await sb.from('orders').delete().eq('id', o.id)
    if (error) return json({ error: `Could not delete: ${error.message}` }, 500)
    await logEvent(sb, 'warn', 'admin', `${who(user)} deleted order ${o.order_number} (${o.status}, ${o.email})`, { total: o.total_kobo / 100, currency: o.currency }, o.order_number)
    return json({ deleted: true, message: `Order ${o.order_number} deleted.` })
  }
  return json({ error: 'Unknown action.' }, 400)
}

// Plain-English health checks for the System page. ok: true (fine) | false (broken) | null (could not check / optional)
async function health(sb) {
  const out = [], add = (key, label, ok, summary, fix = '', detail = null) => out.push({ key, label, ok, summary, fix, detail })
  const ago = (iso) => (iso ? Math.round((Date.now() - new Date(iso)) / 60000) : null)
  const { data: st } = await sb.from('ops_settings').select('key,value')
  const set = Object.fromEntries((st || []).map((r) => [r.key, r.value]))

  // Payments: right key, and Flutterwave accepts it
  const key = (process.env.FLW_SECRET_KEY || '').trim()
  if (!key) add('payments', 'Payments (Flutterwave)', false, 'Not set up: customers cannot pay.', 'Add FLW_SECRET_KEY (Flutterwave → Settings → API Keys → Secret key) in Vercel, then redeploy.')
  else if (/^FLWPUBK/i.test(key)) add('payments', 'Payments (Flutterwave)', false, 'The PUBLIC key was used instead of the secret key, so every payment fails.', 'In Vercel, replace FLW_SECRET_KEY with the Secret key (starts FLWSECK), then redeploy.', { prefix: key.slice(0, 8) })
  else {
    const r = await fetch('https://api.flutterwave.com/v3/transactions?page=1', { headers: { Authorization: `Bearer ${key}` } }).catch(() => null)
    const test = /_TEST/i.test(key)
    if (r?.ok) add('payments', 'Payments (Flutterwave)', test ? null : true, test ? 'Working, but in TEST mode: no real money is taken.' : 'Working. Flutterwave accepts the key.', test ? 'Switch to the Live secret key in Vercel when you are ready to sell.' : '', { mode: test ? 'test' : 'live' })
    else add('payments', 'Payments (Flutterwave)', false, `Flutterwave rejected the key${r ? ` (HTTP ${r.status})` : ' (no answer)'}.`, 'Copy the Live Secret key again from Flutterwave → Settings → API Keys into FLW_SECRET_KEY on Vercel, then redeploy.', { http: r?.status ?? null })
  }
  // Webhook (backup confirmation from Flutterwave)
  const wh = ago(set.webhook_last)
  if (!process.env.FLW_SECRET_HASH) add('webhook', 'Payment notifications (webhook)', null, 'Not set up. Payments are still confirmed by the 2-minute checker.', 'Optional: set a secret hash in Flutterwave → Settings → Webhooks and the same value as FLW_SECRET_HASH on Vercel.')
  else add('webhook', 'Payment notifications (webhook)', true, wh == null ? 'Set up. No notification received yet.' : `Set up. Last notification ${wh < 60 ? `${wh} min` : `${Math.round(wh / 60)} h`} ago.`, '', { last: set.webhook_last || null })
  // Payment checker (pg_cron every 2 min)
  const ck = ago(set.checker_last)
  add('checker', 'Payment checker (every 2 minutes)', ck != null && ck <= 10, ck == null ? 'Has not run yet.' : ck <= 10 ? `Running. Last check ${ck} min ago.` : `Stopped: last check ${ck} min ago.`, ck != null && ck <= 10 ? '' : 'Tell the developer: the Supabase cron job "eds-reconcile-payments" is not reaching /api/reconcile.', { last: set.checker_last || null })
  // Email
  if (!process.env.RESEND_API_KEY) add('email', 'Emails (Resend)', false, 'Not set up: customers get no order emails or sign-in codes.', 'Add RESEND_API_KEY in Vercel, then redeploy.')
  else {
    const from = fromAddress(), domain = from.split('@')[1]?.replace('>', '')
    const r = await fetch('https://api.resend.com/domains', { headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}` } }).catch(() => null)
    const b = r ? await r.json().catch(() => ({})) : {}
    const d = (b.data || []).find((x) => x.name === domain)
    if (r?.ok && d) add('email', 'Emails (Resend)', d.status === 'verified', d.status === 'verified' ? `Working. Sending as ${from}.` : `The domain ${domain} is "${d.status}" in Resend, so emails may not send.`, d.status === 'verified' ? '' : 'In Resend → Domains, finish the DNS records (they go in Vercel → Domains → DNS), then Verify.', { from, domain_status: d.status })
    else if (r?.ok) add('email', 'Emails (Resend)', false, `${domain} is not added in Resend, so emails from ${from} will fail.`, `Add ${domain} in Resend → Domains, or change EMAIL_FROM on Vercel.`, { from })
    else add('email', 'Emails (Resend)', null, `Set up, sending as ${from}. (Your key can only send, so the domain can't be checked from here. Use "Send test email".)`, '', { from, http: r?.status ?? null })
  }
  const { count: failedMails } = await sb.from('ops_events').select('id', { count: 'exact', head: true }).eq('area', 'email').eq('level', 'error').gte('at', new Date(Date.now() - 864e5).toISOString())
  if (failedMails) out.find((c) => c.key === 'email').summary += ` ${failedMails} email${failedMails === 1 ? '' : 's'} failed in the last 24 h.`
  // Database
  const { error: dbErr } = await sb.from('products').select('id', { head: true, count: 'exact' })
  add('database', 'Database (Supabase)', !dbErr, dbErr ? 'The database is not answering.' : 'Working.', dbErr ? 'Check the Supabase project is not paused (supabase.com → project).' : '', dbErr ? { error: dbErr.message } : null)
  // Video protection (optional)
  add('video', 'Course video protection (Bunny)', process.env.BUNNY_TOKEN_KEY ? true : null, process.env.BUNNY_TOKEN_KEY ? 'On. Bunny video links expire after 6 hours.' : 'Off. Only needed if courses use Bunny Stream.', process.env.BUNNY_TOKEN_KEY ? '' : 'Optional: turn on Token Authentication in Bunny and add BUNNY_TOKEN_KEY on Vercel.')
  // Site address
  add('site', 'Website address', !!siteUrl(), siteUrl() || 'Unknown', '', { url: siteUrl() })
  return out
}
