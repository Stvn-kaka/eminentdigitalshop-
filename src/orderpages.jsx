import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { CheckCircle2, XCircle, Loader2, Download } from 'lucide-react'
import { useCart } from './lib/cart'
import { primary } from './ui'
const call = (fn, qs) => fetch(`/api/${fn}?${qs}`).then((r) => r.json())
const box = 'mx-auto max-w-xl px-5 py-24 text-center'
export function Success() {
  const [sp] = useSearchParams()
  const { clear } = useCart()
  const [d, setD] = useState(null)
  useEffect(() => {
    if (sp.get('status') === 'cancelled') { setD({ status: 'failed' }); return }
    let n = 0, stop = false
    const go = async () => {
      const r = await call('verify', sp.toString()).catch(() => ({ status: 'error' }))
      if (stop) return
      if (r.status === 'paid') { clear(); setD(r) } else if (r.status === 'pending' && n++ < 10) setTimeout(go, 3000)
      else setD({ status: 'failed' })
    }
    go()
    return () => { stop = true }
  }, [])
  if (!d) return <div className={box}><Loader2 className="mx-auto animate-spin text-brand" size={40} /><p className="mt-4 text-lg">Confirming your payment…</p></div>
  if (d.status !== 'paid') return <div className={box}><XCircle className="mx-auto text-accent" size={48} /><h1 className="mt-4 text-3xl font-bold">Payment not completed</h1><p className="mt-2 opacity-70">Your payment didn’t go through. You haven’t been charged.</p><Link to="/checkout" className={`${primary} mt-6`}>Try again</Link></div>
  return (
    <div className={box}>
      <CheckCircle2 className="mx-auto text-brand" size={56} />
      <h1 className="mt-4 text-3xl font-bold">Thank you!</h1>
      <p className="mt-2 opacity-70">Order {d.order_number}. We’ve also emailed your links.</p>
      <div className="mt-8 space-y-3">{d.items.map((i) => <Link key={i.download_token} to={`/download/${i.download_token}`} className={`${primary} w-full`}><Download size={18} /> {i.title_snapshot}</Link>)}</div>
    </div>
  )
}
export function DownloadPage() {
  const { token } = useParams()
  const [d, setD] = useState(null)
  useEffect(() => { call('download', `token=${token}`).then(setD).catch(() => setD({ error: 'Something went wrong. Please try again.' })) }, [token])
  if (!d) return <div className={box}><Loader2 className="mx-auto animate-spin text-brand" size={40} /></div>
  if (d.error) return <div className={box}><XCircle className="mx-auto text-accent" size={48} /><p className="mt-4 text-lg">{d.error}</p></div>
  return <div className={box}><h1 className="text-3xl font-bold">{d.title}</h1><div className="mt-8 space-y-3">{d.files.map((f) => <a key={f.url} href={f.url} className={`${primary} w-full`}><Download size={18} /> {f.name}</a>)}</div><p className="mt-6 text-sm opacity-60">Links expire in 5 minutes. Reopen this page for a fresh one.</p></div>
}
