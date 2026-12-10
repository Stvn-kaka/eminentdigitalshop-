import { db, json, adminFrom, settle, fulfill, orderEmail } from './lib.mjs'
// Admin-only order tools: check a payment again with Flutterwave, resend the order email, or mark paid by hand.
export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  const sb = db()
  if (!(await adminFrom(req, sb))) return json({ error: 'Please sign in as an admin.' }, 401)
  const { action, order_id } = await req.json().catch(() => ({}))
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
    const ok = await orderEmail(sb, o)
    return ok ? json({ message: `Email sent again to ${o.email}.` }) : json({ error: 'The email could not be sent. Check that Resend is set up.' }, 502)
  }
  if (action === 'markpaid') {
    if (o.status === 'paid') return json({ message: 'This order is already paid.' })
    await fulfill(sb, o.id, { channel: 'manual' })
    return json({ status: 'paid', message: 'Marked as paid. The buyer has been emailed their products.' })
  }
  return json({ error: 'Unknown action.' }, 400)
}
