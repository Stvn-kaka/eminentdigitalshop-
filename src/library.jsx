import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Download, LogOut, Mail, Loader2, Smartphone, CheckCircle2, PlayCircle } from 'lucide-react'
import { supabase } from './lib/supabase'
import { useSession } from './lib/auth'
import { Cover, primary, ghost } from './ui'

const wrap = 'mx-auto max-w-6xl px-5 py-12'

// "Add to home screen" for browsers that support it (Android Chrome and others).
function useInstall() {
  const [ev, setEv] = useState(null), [done, setDone] = useState(false)
  useEffect(() => {
    const on = (e) => { e.preventDefault(); setEv(e) }
    const ok = () => setDone(true)
    window.addEventListener('beforeinstallprompt', on); window.addEventListener('appinstalled', ok)
    return () => { window.removeEventListener('beforeinstallprompt', on); window.removeEventListener('appinstalled', ok) }
  }, [])
  const standalone = typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)').matches
  return { can: !!ev && !done && !standalone, install: async () => { ev?.prompt(); await ev?.userChoice; setEv(null) } }
}

export function SignIn({ compact = false }) {
  const [email, setEmail] = useState(''), [st, setSt] = useState(''), [err, setErr] = useState(''), [code, setCode] = useState('')
  const clean = () => email.trim().toLowerCase()
  async function go(e) {
    e.preventDefault(); setSt('sending'); setErr('')
    // Our own branded email first; falls back to Supabase's email only if ours isn't set up.
    const r = await fetch('/api/signin', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: clean() }) })
      .then((x) => x.json()).catch(() => ({ error: 'network' }))
    if (r.ok) { setSt('sent'); return }
    if (r.error === 'email_not_configured') {
      const { error } = await supabase.auth.signInWithOtp({ email: clean(), options: { emailRedirectTo: `${location.origin}/library`, shouldCreateUser: true } })
      if (!error) { setSt('sent'); return }
    }
    setErr((r.error === 'network' ? 'Check your internet connection and try again.' : 'We could not send the link. Please try again in a minute.') + (r.detail ? `\n(${r.detail})` : '')); setSt('')
  }
  async function useCode(e) {
    e.preventDefault(); setErr(''); setSt('checking')
    const { error } = await supabase.auth.verifyOtp({ email: clean(), token: code.trim(), type: 'email' })
    if (error) { setErr('That code is wrong or has expired. Ask for a new link.'); setSt('sent') }
  }
  const box = compact ? 'text-center' : 'mx-auto max-w-md rounded-3xl border border-black/10 bg-white p-6 text-center sm:p-8'
  if (st === 'sent' || st === 'checking') return (
    <div className={box}>
      <Mail className="mx-auto text-brand" size={40} aria-hidden="true" />
      <h2 className="mt-4 text-2xl font-bold">Check your email</h2>
      <p className="mt-2 opacity-80">If <b>{email}</b> has bought from us, a sign-in link and a 6-digit code are on their way. Can't find it? Check spam or promotions.</p>
      <form onSubmit={useCode} className="mt-5 text-left">
        <label className="block text-sm font-semibold">Or type the 6-digit code
          <input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="123456" className="mt-1 min-h-12 w-full rounded-xl border border-black/20 bg-white px-4 py-3 text-center text-xl tracking-[0.4em]" />
        </label>
        {err && <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">{err}</p>}
        <button disabled={code.length < 6 || st === 'checking'} className={`${primary} mt-3 w-full disabled:opacity-60`}>{st === 'checking' ? 'Checking…' : 'Open my library'}</button>
      </form>
      <button onClick={() => { setSt(''); setCode(''); setErr('') }} className="mt-4 min-h-11 font-semibold text-brand underline-offset-4 hover:underline">Use a different email</button>
    </div>
  )
  return (
    <form onSubmit={go} className={compact ? '' : 'mx-auto max-w-md rounded-3xl border border-black/10 bg-white p-6 sm:p-8'}>
      {!compact && <><h2 className="text-2xl font-bold">Sign in to your library</h2>
      <p className="mt-2 opacity-80">Use the email you bought with. We'll send you a one-tap sign-in link. No password needed.</p></>}
      <label className={`${compact ? '' : 'mt-5 '}block text-sm font-semibold`}>Email address
        <input required type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className="mt-1 min-h-12 w-full rounded-xl border border-black/20 bg-white px-4 py-3 text-base font-normal" />
      </label>
      {err && <p className="mt-3 whitespace-pre-line break-words rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">{err}</p>}
      <button disabled={st === 'sending'} className={`${primary} mt-4 w-full disabled:opacity-60`}>{st === 'sending' ? 'Sending…' : 'Email me a sign-in link'}</button>
    </form>
  )
}

function Book({ b }) {
  const course = b.delivery === 'course'
  const read = b.delivery === 'reader' || b.delivery === 'both'
  const pct = b.pages ? Math.min(100, Math.round((b.page / b.pages) * 100)) : 0
  return (
    <li className="flex flex-col overflow-hidden rounded-2xl border border-black/10 bg-white">
      <div className="aspect-[4/3] overflow-hidden bg-black/5"><Cover p={b} /></div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <h3 className="font-serif text-xl leading-snug">{b.title}</h3>
        {read && <div><div className="h-2 overflow-hidden rounded-full bg-black/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Reading progress"><div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} /></div><p className="mt-1 text-sm opacity-75">{pct ? `${pct}% read · page ${b.page} of ${b.pages}` : 'Not started yet'}</p></div>}
        <div className="mt-auto flex flex-wrap gap-2">
          {course && <Link to={`/learn/${b.slug}`} className={`${primary} flex-1`}><PlayCircle size={18} aria-hidden="true" /> Watch course</Link>}
          {read && <Link to={`/read/${b.slug}`} className={`${primary} flex-1`}><BookOpen size={18} aria-hidden="true" /> {pct ? 'Continue reading' : 'Start reading'}</Link>}
          {b.download_token && <Link to={`/download/${b.download_token}`} className={read ? ghost : `${primary} flex-1`}><Download size={18} aria-hidden="true" /> Download</Link>}
        </div>
      </div>
    </li>
  )
}

export function Library() {
  const session = useSession()
  const [books, setBooks] = useState(null), [err, setErr] = useState('')
  const { can, install } = useInstall()
  const [linkErr, setLinkErr] = useState('')
  // Coming from our sign-in email: finish signing in, then tidy the address bar.
  useEffect(() => {
    const q = new URLSearchParams(location.search), th = q.get('token_hash')
    if (!th || !supabase) return
    supabase.auth.verifyOtp({ token_hash: th, type: 'email' }).then(({ error }) => {
      if (error) setLinkErr('That sign-in link has expired or was already used. Ask for a new one below.')
      history.replaceState(null, '', '/library')
    })
  }, [])
  useEffect(() => {
    if (!session) return
    supabase.rpc('my_library').then(({ data, error }) => {
      if (error) { setErr('Your library is being set up. Please check back soon, or use the download link in your order email.'); setBooks([]) }
      else setBooks((data || []).map((r) => ({ ...r, id: r.product_id })))
    })
  }, [session?.user?.id])
  if (!supabase) return <div className={wrap}><h1 className="text-4xl font-bold">My Library</h1><p className="mt-4 opacity-80">The library is not available on this preview.</p></div>
  return (
    <div className={wrap}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-4xl font-bold md:text-5xl">My Library</h1><p className="mt-2 opacity-80">{session ? <>Signed in as <b>{session.user.email}</b></> : 'All your books in one place, on any device.'}</p></div>
        <div className="flex flex-wrap gap-2">
          {can && <button onClick={install} className={ghost}><Smartphone size={18} aria-hidden="true" /> Add to home screen</button>}
          {session && <button onClick={() => supabase.auth.signOut()} className={ghost}><LogOut size={18} aria-hidden="true" /> Sign out</button>}
        </div>
      </div>
      <div className="mt-10">
        {session === undefined && <Loader2 className="mx-auto animate-spin text-brand" size={36} aria-label="Loading" />}
        {session === null && <>{linkErr && <p className="mx-auto mb-4 max-w-md rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">{linkErr}</p>}<SignIn /></>}
        {session && books === null && <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((i) => <div key={i} className="h-80 animate-pulse rounded-2xl bg-black/5" />)}</div>}
        {session && err && <p className="rounded-2xl bg-amber-50 p-5" role="status">{err}</p>}
        {session && books?.length === 0 && !err && (
          <div className="rounded-3xl border border-dashed border-black/20 p-10 text-center">
            <p className="text-lg">No books here yet.</p>
            <p className="mt-1 opacity-80">Books you buy with <b>{session.user.email}</b> will show up here automatically.</p>
            <Link to="/shop" className={`${primary} mt-5`}>Browse the shop</Link>
          </div>
        )}
        {session && books?.length > 0 && <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{books.map((b) => <Book key={b.id} b={b} />)}</ul>}
      </div>
      {session && books?.length > 0 && <p className="mt-8 flex items-center gap-2 text-sm opacity-75"><CheckCircle2 size={16} aria-hidden="true" /> Your reading position is saved automatically, so you can pick up on any device.</p>}
    </div>
  )
}
