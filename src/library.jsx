import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Download, LogOut, Mail, Loader2, Smartphone, CheckCircle2, PlayCircle, X, Share, PlusSquare, Copy, Compass, EllipsisVertical, Menu, MonitorDown, House } from 'lucide-react'
import { useInstall, snooze, markInstalled } from './lib/install'
import { supabase } from './lib/supabase'
import { useSession } from './lib/auth'
import { Cover, primary, ghost } from './ui'

const wrap = 'mx-auto max-w-6xl px-5 py-12'

export function SignIn({ compact = false }) {
  const [email, setEmail] = useState(''), [st, setSt] = useState(''), [err, setErr] = useState(''), [code, setCode] = useState(''), [wait, setWait] = useState(0), [codeLen, setCodeLen] = useState(6)
  const clean = () => email.trim().toLowerCase()
  async function go(e) {
    e.preventDefault(); setSt('sending'); setErr('')
    // Our own branded email first; falls back to Supabase's email only if ours isn't set up.
    const r = await fetch('/api/signin', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: clean() }) })
      .then((x) => x.json()).catch(() => ({ error: 'network' }))
    if (r.ok) { setSt('sent'); setWait(30); if (r.len) setCodeLen(r.len); return }
    if (r.error === 'email_not_configured') {
      const { error } = await supabase.auth.signInWithOtp({ email: clean(), options: { emailRedirectTo: `${location.origin}/library`, shouldCreateUser: true } })
      if (!error) { setSt('sent'); return }
    }
    setErr((r.error === 'network' ? 'Check your internet connection and try again.' : 'We could not send the link. Please try again in a minute.') + (r.detail ? `\n(${r.detail})` : '')); setSt('')
  }
  const box = compact ? 'text-center' : 'mx-auto max-w-md rounded-3xl border border-black/10 bg-white p-6 text-center sm:p-8'
  useEffect(() => { if (!wait) return; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t) }, [wait])
  // One check at a time: pasting or autofill can fire the box several times, and a code only works once.
  const busy = useRef(''), tried = useRef(new Set())
  const verify = async (c) => {
    if (busy.current || tried.current.has(c)) return
    busy.current = c; setErr(''); setSt('checking')
    // The code we email is a magic-link code; older Supabase setups label it differently, so try each in turn.
    // A wrong-type attempt doesn't use up the code, so trying them one after another is safe.
    let ok = false
    for (const type of ['magiclink', 'email', 'recovery']) {
      const { error } = await supabase.auth.verifyOtp({ email: clean(), token: c, type })
      if (!error) { ok = true; break }
    }
    busy.current = ''
    if (!ok) { tried.current.add(c); setErr('That code didn\'t work. Use the code from the newest email, or send a new one.'); setSt('sent'); setCode('') }
  }
  const onCode = (v) => { const c = v.replace(/\D/g, '').slice(0, 8); setCode(c); if (c.length >= 6 && c.length === (codeLen || 6)) verify(c) }
  // Shortcut to their inbox, based on the email they typed and their phone.
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent), android = /android/i.test(navigator.userAgent)
  const gmail = /@(gmail|googlemail)\.com$/i.test(clean())
  const inbox = gmail ? { label: 'Open Gmail', href: ios ? 'googlegmail://' : 'https://mail.google.com/mail/u/0/#inbox' }
    : ios ? { label: 'Open Mail', href: 'message://' }
    : /@(yahoo|ymail)\./i.test(clean()) ? { label: 'Open Yahoo Mail', href: 'https://mail.yahoo.com' }
    : /@(outlook|hotmail|live)\./i.test(clean()) ? { label: 'Open Outlook', href: 'https://outlook.live.com/mail/' }
    : android ? { label: 'Open email app', href: 'intent://#Intent;action=android.intent.action.MAIN;category=android.intent.category.APP_EMAIL;end' } : null
  if (st === 'sent' || st === 'checking') return (
    <div className={box}>
      <Mail className="mx-auto text-brand" size={40} aria-hidden="true" />
      <h2 className="mt-4 text-2xl font-bold">Check your email</h2>
      <p className="mt-2 opacity-80">We sent a {codeLen}-digit code to <b>{email}</b>. You'll see it in the email's subject, even from the notification.</p>
      {inbox && <a href={inbox.href} className={`${ghost} mt-4 w-full`}><Mail size={18} aria-hidden="true" /> {inbox.label}</a>}
      <label className="mt-5 block text-left text-sm font-semibold">Enter the code
        <input value={code} onChange={(e) => onCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={codeLen} placeholder="••••••" autoFocus
          className="mt-1 min-h-14 w-full rounded-xl border border-black/20 bg-white px-4 py-3 text-center text-2xl font-bold tracking-[0.5em]" aria-describedby="code-help" />
      </label>
      <p id="code-help" className="mt-2 text-left text-xs opacity-60">Or just tap <b>Open my library</b> in the email.</p>
      {st === 'checking' && <p className="mt-3 flex items-center justify-center gap-2 text-sm" role="status"><Loader2 className="animate-spin" size={16} aria-hidden="true" /> Signing you in…</p>}
      {err && <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">{err}</p>}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 text-sm">
        <button disabled={wait > 0} onClick={(e) => { setCode(''); go(e) }} className="min-h-11 font-semibold text-brand underline-offset-4 hover:underline disabled:opacity-50">{wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}</button>
        <button onClick={() => { setSt(''); setErr(''); setCode('') }} className="min-h-11 font-semibold text-brand underline-offset-4 hover:underline">Use a different email</button>
      </div>
    </div>
  )
  return (
    <form onSubmit={go} className={compact ? '' : 'mx-auto max-w-md rounded-3xl border border-black/10 bg-white p-6 sm:p-8'}>
      {!compact && <><h2 className="text-2xl font-bold">Sign in to your library</h2>
      <p className="mt-2 opacity-80">Use the email you bought with. We'll send you a 6-digit code. No password needed, and you stay signed in.</p></>}
      <label className={`${compact ? '' : 'mt-5 '}block text-sm font-semibold`}>Email address
        <input required type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className="mt-1 min-h-12 w-full rounded-xl border border-black/20 bg-white px-4 py-3 text-base font-normal" />
      </label>
      {err && <p className="mt-3 whitespace-pre-line break-words rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">{err}</p>}
      <button disabled={st === 'sending'} className={`${primary} mt-4 w-full disabled:opacity-60`}>{st === 'sending' ? 'Sending…' : 'Send my code'}</button>
    </form>
  )
}

// ---------- Get the app: welcome sheet after sign-in, iPhone steps, and the slim install strip ----------
// Step-by-step install for each phone and browser (no popup exists outside Android Chrome & desktop Chrome/Edge).
function InstallSteps({ mode, browser }) {
  const I = { share: Share, add: PlusSquare, dots: EllipsisVertical, menu: Menu, done: CheckCircle2, monitor: MonitorDown, home: House }
  const iosChrome = browser === 'chrome' || browser === 'edge' || browser === 'firefox'
  const steps = mode === 'ios' ? [
      ['share', <>Tap the <b>Share</b> button {iosChrome ? <>(top right, next to the address bar)</> : <>at the bottom of Safari</>}</>],
      ['add', <>Scroll down and tap <b>Add to Home Screen</b></>],
      ['done', <>Tap <b>Add</b>. EDS Library is now on your home screen</>],
    ] : mode === 'android' ? (
      browser === 'samsung' ? [
        ['menu', <>Tap the <b>menu</b> button (☰) at the bottom right</>],
        ['add', <>Tap <b>Add page to</b>, then <b>Home screen</b></>],
        ['done', <>Tap <b>Add</b>. EDS Library is now on your home screen</>],
      ] : browser === 'firefox' ? [
        ['dots', <>Tap the <b>⋮</b> menu</>],
        ['add', <>Tap <b>Add app to Home screen</b> (or <b>Install</b>)</>],
        ['done', <>Tap <b>Add</b>. EDS Library is now on your home screen</>],
      ] : browser === 'opera' ? [
        ['dots', <>Tap the <b>⋮</b> menu at the top right</>],
        ['add', <>Tap <b>Add to</b>, then <b>Home screen</b></>],
        ['done', <>Tap <b>Add</b>. EDS Library is now on your home screen</>],
      ] : [
        ['dots', <>Tap the <b>⋮</b> menu at the top right of Chrome</>],
        ['add', <>Tap <b>Install app</b> or <b>Add to Home screen</b></>],
        ['done', <>Tap <b>Install</b>. EDS Library is now with your other apps</>],
      ]
    ) : mode === 'desktop' ? (
      browser === 'safari' ? [
        ['menu', <>In the top menu bar, click <b>File</b></>],
        ['add', <>Click <b>Add to Dock</b></>],
        ['done', <>Click <b>Add</b>. EDS Library is now in your Dock</>],
      ] : [
        ['monitor', <>Click the <b>install</b> icon at the right end of the address bar, or open the <b>{browser === 'edge' ? '⋯' : '⋮'}</b> menu</>],
        ['add', <>Choose <b>{browser === 'edge' ? 'Apps › Install this site as an app' : 'Install EDS Library'}</b></>],
        ['done', <>Click <b>Install</b>. EDS Library opens in its own window</>],
      ]
    ) : []
  return (
    <ol className="space-y-3 text-left">
      {steps.map(([k, t], i) => { const Ic = I[k]; return <li key={i} className="flex items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-green-50 text-brand"><Ic size={20} aria-hidden="true" /></span><span>{t}</span></li> })}
    </ol>
  )
}
function OpenInBrowser() {
  const [copied, setCopied] = useState(false)
  return (
    <div className="space-y-3 text-left">
      <p className="flex items-start gap-3"><Compass className="mt-0.5 shrink-0 text-brand" size={20} aria-hidden="true" /><span>You opened this inside another app. To install, tap the <b>⋯</b> menu and choose <b>Open in browser</b> (Safari or Chrome), then come back to EDS Library.</span></p>
      <button type="button" onClick={() => { navigator.clipboard?.writeText(`${location.origin}/library`).then(() => setCopied(true)) }} className={`${ghost} w-full`}><Copy size={16} aria-hidden="true" /> {copied ? 'Link copied' : 'Copy the library link'}</button>
    </div>
  )
}
function Sheet({ children, onClose, label }) {
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={label}>
      <button className="absolute inset-0 bg-black/40" onClick={onClose} aria-label="Close" />
      <div className="absolute inset-x-0 bottom-0 mx-auto max-w-md rounded-t-3xl bg-white px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-3 shadow-2xl sm:bottom-6 sm:rounded-3xl">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-black/15" aria-hidden="true" />
        {children}
      </div>
    </div>
  )
}
// Shown once, right after someone signs in from the email link.
function Welcome({ onClose }) {
  const { mode, install, browser, mobile } = useInstall()
  const [steps, setSteps] = useState(false)
  const get = async () => { if (mode === 'prompt') { await install(); onClose() } else setSteps(true) }
  return (
    <Sheet onClose={onClose} label="Get the EDS Library app">
      <div className="text-center">
        <img src="/eds-app-192.png" alt="" width="72" height="72" className="mx-auto h-18 w-18 rounded-[22%]" />
        <h2 className="mt-4 text-2xl font-bold">You're in!</h2>
        {!steps ? <>
          <p className="mt-2 opacity-80">Get the <b>EDS Library</b> app {mobile ? 'on your phone' : 'on this computer'}. One tap to open your books and courses next time, no email link needed.</p>
          <div className="mt-6 grid gap-2">
            <button onClick={get} className={`${primary} w-full`}><Smartphone size={18} aria-hidden="true" /> Get the app</button>
            <button onClick={onClose} className={`${ghost} w-full`}>Continue reading</button>
          </div>
        </> : <>
          <p className="mb-5 mt-2 opacity-80">{mode === 'open-in-browser' ? 'One quick step first.' : mobile ? 'Three quick taps:' : 'Three quick clicks:'}</p>
          {mode === 'open-in-browser' ? <OpenInBrowser /> : <InstallSteps mode={mode} browser={browser} />}
          <button onClick={() => { if (mode !== 'open-in-browser') markInstalled(); onClose() }} className={`${primary} mt-6 w-full`}>{mode === 'open-in-browser' ? 'Got it, continue reading' : "I've added it"}</button>
          {mode !== 'open-in-browser' && <button onClick={onClose} className="mt-2 min-h-11 w-full text-sm font-semibold text-brand">Continue reading for now</button>}
        </>}
      </div>
    </Sheet>
  )
}
// Slim strip at the bottom for people who haven't installed yet. Closing it hides it for 3 days.
function InstallStrip() {
  const { mode, install, browser, mobile } = useInstall()
  const [hidden, setHidden] = useState(() => Date.now() < snooze.until())
  const [steps, setSteps] = useState(false)
  if (hidden || mode === 'app' || mode === 'none') return null
  const close = () => { snooze.set(3); setHidden(true) }
  // Already installed on this phone but reading in the browser: point them to the app instead.
  if (mode === 'installed') return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-black/10 bg-brand-dark pb-[env(safe-area-inset-bottom)] text-white" role="region" aria-label="Open the app">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2.5">
          <img src="/eds-app-192.png" alt="" width="36" height="36" className="h-9 w-9 shrink-0 rounded-[22%]" />
          <p className="min-w-0 flex-1 text-sm leading-tight"><b className="block">You have the EDS Library app</b><span className="opacity-80">{mobile ? 'Open it from your home screen' : 'Open it from your apps'} for the best reading</span></p>
          <button onClick={close} className="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-white/10" aria-label="Close"><X size={18} /></button>
        </div>
      </div>
      <div className="h-20" aria-hidden="true" />
    </>
  )
  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-black/10 bg-brand-dark pb-[env(safe-area-inset-bottom)] text-white shadow-[0_-8px_24px_rgba(0,0,0,.15)]" role="region" aria-label="Install the app">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2.5">
          <img src="/eds-app-192.png" alt="" width="36" height="36" className="h-9 w-9 shrink-0 rounded-[22%]" />
          <p className="min-w-0 flex-1 text-sm leading-tight"><b className="block">EDS Library app</b><span className="opacity-80">Open your books in one tap</span></p>
          <button onClick={async () => { if (mode === 'prompt') { if (await install()) setHidden(true) } else setSteps(true) }} className="shrink-0 rounded-full bg-white px-4 py-2 text-sm font-bold text-brand-dark">Install</button>
          <button onClick={close} className="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-white/10" aria-label="Not now"><X size={18} /></button>
        </div>
      </div>
      <div className="h-20" aria-hidden="true" />
      {steps && <Sheet onClose={() => setSteps(false)} label="Install EDS Library">
        <h2 className="mb-4 text-center text-xl font-bold">Add EDS Library to your {mobile ? 'phone' : 'computer'}</h2>
        {mode === 'open-in-browser' ? <OpenInBrowser /> : <InstallSteps mode={mode} browser={browser} />}
        <button onClick={() => { markInstalled(); setSteps(false) }} className={`${primary} mt-6 w-full`}>I've added it</button>
        <button onClick={() => setSteps(false)} className="mt-2 min-h-11 w-full text-sm font-semibold text-brand">Maybe later</button>
      </Sheet>}
    </>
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
  const { mode, install } = useInstall()
  const [linkErr, setLinkErr] = useState(''), [welcome, setWelcome] = useState(false)
  // Coming from our sign-in email: finish signing in, then tidy the address bar.
  useEffect(() => {
    const q = new URLSearchParams(location.search), th = q.get('token_hash')
    if (!th || !supabase) return
    supabase.auth.verifyOtp({ token_hash: th, type: 'email' }).then(({ error }) => {
      if (error) setLinkErr('That sign-in link has expired or was already used. Ask for a new one below.')
      else if (!['app', 'installed', 'none'].includes(mode)) setWelcome(true)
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
          {mode === 'prompt' && <button onClick={install} className={ghost}><Smartphone size={18} aria-hidden="true" /> Get the EDS Library app</button>}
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
      {session && !welcome && <InstallStrip />}
      {welcome && <Welcome onClose={() => setWelcome(false)} />}
    </div>
  )
}
