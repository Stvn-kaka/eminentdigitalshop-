import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { CheckCircle2, XCircle, Loader2, Download, Mail, BookOpen, PlayCircle } from 'lucide-react'
import { useCart } from './lib/cart'
import { primary, ghost } from './ui'
// Every request gives up after 15s, so a bad mobile connection can never leave a page spinning forever.
const call = (fn, qs) => {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 15000)
  return fetch(`/api/${fn}?${qs}`, { signal: c.signal, cache: 'no-store' }).then((r) => r.json()).finally(() => clearTimeout(t))
}
const box = 'mx-auto max-w-xl px-5 py-20 text-center'
export function Success() {
  const [sp] = useSearchParams()
  const { clear } = useCart()
  const [d, setD] = useState(null)
  useEffect(() => {
    // Check with the server a few times (about 45s at most), then always show a clear answer.
    let n = 0, stop = false
    const until = Date.now() + 45000
    const go = async () => {
      const r = await call('verify', sp.toString()).catch(() => ({ status: 'retry' }))
      if (stop) return
      if (r.status === 'paid') { clear(); setD(r); return }
      if (r.status === 'failed' || r.status === 'cancelled') { setD(r); return }
      if (r.status === 'not_found') { setD({ status: 'failed' }); return }
      if (Date.now() < until && n++ < 12) setTimeout(go, 3000)
      else setD({ status: 'unconfirmed' })
    }
    go()
    return () => { stop = true }
  }, [])
  if (!d) return <div className={box} role="status"><Loader2 className="mx-auto animate-spin text-brand" size={40} aria-hidden="true" /><p className="mt-4 text-lg">Confirming your payment…</p><p className="mt-1 text-sm opacity-70">This usually takes a few seconds. Please keep this page open.</p></div>
  if (d.status !== 'paid') return (
    <div className={box}>
      <XCircle className="mx-auto text-accent" size={48} aria-hidden="true" />
      <h1 className="mt-4 text-3xl font-bold">{d.status === 'cancelled' ? 'Payment cancelled' : d.status === 'unconfirmed' ? "We couldn't confirm your payment yet" : "Your payment didn't go through"}</h1>
      <p className="mt-3 opacity-75">{d.status === 'unconfirmed'
        ? 'If money left your account, your download link will arrive by email shortly. If it does not arrive within 30 minutes, contact us with the email you used and we will sort it out.'
        : d.status === 'failed'
          ? 'Your bank or card provider declined it, so nothing was bought. Your cart is still saved. Try again, or use another card, bank transfer or USSD on the payment page.'
          : 'Nothing was bought, and your cart is still saved.'}</p>
      {d.status !== 'unconfirmed' && <p className="mt-2 text-sm opacity-60">If money left your account anyway, contact us and we will sort it out.</p>}
      <div className="mt-6 flex flex-wrap justify-center gap-3"><Link to="/checkout" className={primary}>Try again</Link><Link to="/contact" className={ghost}>Contact us</Link></div>
    </div>
  )
  return (
    <div className={box}>
      <CheckCircle2 className="mx-auto text-brand" size={56} aria-hidden="true" />
      <h1 className="mt-4 text-3xl font-bold">Thank you! Your order is ready</h1>
      <p className="mt-2 opacity-75">Order {d.order_number}. Everything you bought is ready below. Enjoy!</p>
      <div className="mt-8 space-y-3">{d.items.map((i, n) => <div key={i.key || i.download_token || n} className="space-y-2">
        {i.delivery && i.delivery !== 'download' && <Link to="/library" className={`${primary} w-full`}>{i.delivery === 'course' ? <PlayCircle size={18} aria-hidden="true" /> : <BookOpen size={18} aria-hidden="true" />} {i.delivery === 'course' ? 'Watch' : 'Read'} {i.title_snapshot}</Link>}
        {i.download_token && <Link to={`/download/${i.download_token}`} className={i.delivery === 'both' ? `${ghost} w-full` : `${primary} w-full`}><Download size={18} aria-hidden="true" /> Download {i.title_snapshot}</Link>}
      </div>)}</div>
      {d.items.some((i) => i.delivery && i.delivery !== 'download') && <p className="mt-4 text-sm opacity-80">To read or watch online, sign in to <Link to="/library" className="font-semibold text-brand underline">My Library</Link> with {d.email ? <b>{d.email}</b> : 'the email you used'}. We'll send you a one-tap sign-in link.</p>}
      <p className="mt-6 flex items-start justify-center gap-2 text-sm opacity-75"><Mail size={16} className="mt-0.5 shrink-0" aria-hidden="true" /> We've also emailed your download links. Can't find the email? Check your spam or promotions folder.</p>
      <Link to="/shop" className="mt-6 inline-flex min-h-11 items-center font-semibold text-brand underline-offset-4 hover:underline">Keep browsing the shop</Link>
    </div>
  )
}
export function DownloadPage() {
  const { token } = useParams()
  const [d, setD] = useState(null)
  useEffect(() => { call('download', `token=${token}`).then(setD).catch(() => setD({ error: 'Something went wrong. Please check your connection and try again.' })) }, [token])
  if (!d) return <div className={box} role="status"><Loader2 className="mx-auto animate-spin text-brand" size={40} aria-hidden="true" /><p className="mt-4">Preparing your download…</p></div>
  if (d.reader) return <div className={box}><BookOpen className="mx-auto text-brand" size={48} aria-hidden="true" /><h1 className="mt-4 text-2xl font-bold">{d.title} is {d.course ? 'watched' : 'read'} online</h1><p className="mt-2 opacity-80">Open it in your library and sign in with the email you used to buy it.</p><Link to="/library" className={`${primary} mt-6`}>Go to my library</Link></div>
  if (d.error) return <div className={box}><XCircle className="mx-auto text-accent" size={48} aria-hidden="true" /><h1 className="mt-4 text-2xl font-bold">We couldn't open this download</h1><p className="mt-2 opacity-75">{d.error}</p><Link to="/contact" className={`${primary} mt-6`}>Contact us for help</Link></div>
  return <div className={box}><p className="text-sm font-semibold uppercase tracking-wide text-brand">Your download</p><h1 className="mt-2 text-3xl font-bold">{d.title}</h1><div className="mt-8 space-y-3">{d.files.map((f) => <a key={f.url} href={f.url} className={`${primary} w-full`}><Download size={18} aria-hidden="true" /> Download {f.name}</a>)}</div><p className="mt-6 text-sm opacity-70">For your security, each link works for 5 minutes. Just reopen this page any time for a fresh one.</p></div>
}
