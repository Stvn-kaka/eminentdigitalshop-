import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { LayoutDashboard, Package, Receipt, SlidersHorizontal, Mail, LogOut, Users, Smartphone, Plus, Pencil, Trash2, ExternalLink, Upload, FileText, Image as ImageIcon, ArrowLeft, Loader2, Lock, CheckCircle2, X, Clock, ChevronRight, ChevronDown, ArrowUp, ArrowDown, Search, Copy, Send, RefreshCw, BadgeCheck, UserRound, Download, Ellipsis, BookOpen, Video, AlertTriangle, MinusCircle, Activity } from 'lucide-react'
import { supabase } from './lib/supabase'
import { naira } from './lib/data'
import { refreshSite } from './lib/site'
import { Cover } from './ui'
import { videoSource, hostName } from './lib/video'

const inp = 'w-full rounded-xl border border-black/20 bg-white px-4 py-3 text-base focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25'
const btn = 'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition active:scale-95 disabled:opacity-50'
const solid = `${btn} bg-brand text-white hover:bg-brand-dark`
const outline = `${btn} border border-black/20 bg-white hover:bg-black/5`
const danger = `${btn} border border-red-200 text-accent hover:bg-red-50`
const card = 'rounded-2xl border border-black/10 bg-white p-4 sm:p-6'
const tone = { published: 'bg-green-100 text-green-800', paid: 'bg-green-100 text-green-800', draft: 'bg-amber-100 text-amber-800', pending: 'bg-amber-100 text-amber-800', archived: 'bg-gray-200 text-gray-700', failed: 'bg-red-100 text-red-700', abandoned: 'bg-gray-200 text-gray-700', refunded: 'bg-blue-100 text-blue-800', unpaid: 'bg-amber-100 text-amber-800' }
const Badge = ({ s }) => <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${tone[s] || tone.draft}`}>{s}</span>
const Field = ({ label, hint, children }) => <label className="block"><span className="mb-1.5 block text-sm font-semibold">{label}</span>{children}{hint && <span className="mt-1 block text-xs opacity-60">{hint}</span>}</label>
const Head = ({ title, sub, children }) => <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div className="min-w-0"><h2 className="hidden text-3xl font-bold md:block">{title}</h2>{sub && <p className="text-sm opacity-60">{sub}</p>}</div>{children}</div>
const Empty = ({ icon: I, text }) => <div className="grid place-items-center gap-2 p-10 text-center opacity-60"><I size={32} /><p>{text}</p></div>
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
// Uploaded files get unique names, so browsers can cache them for a year.
const up = async (bucket, file) => {
  const path = `${Date.now()}-${file.name.replace(/[^\w.-]/g, '_')}`
  const { error } = await supabase.storage.from(bucket).upload(path, file, { cacheControl: '31536000' })
  if (error) throw error
  return path
}
// Cover photos: resize to at most 1600px and save as WebP before upload, so a 2 MB PNG becomes ~100 KB.
// Keeps the original if the browser can't convert it or the result isn't smaller.
const shrink = async (file, max = 1600) => {
  if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) return file
  try {
    const bmp = await createImageBitmap(file)
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height)
    const blob = await new Promise((r) => c.toBlob(r, 'image/webp', 0.82))
    if (!blob || blob.type !== 'image/webp' || blob.size >= file.size) return file
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.webp', { type: 'image/webp' })
  } catch { return file }
}
const Center = ({ children }) => <div className="mx-auto max-w-sm px-5 py-24 text-center">{children}</div>

function Login({ done }) {
  const [e, setE] = useState(''), [p, setP] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const go = async (ev) => { ev.preventDefault(); setBusy(true); const { error } = await supabase.auth.signInWithPassword({ email: e, password: p }); setBusy(false); error ? setErr(error.message) : done() }
  return (
    <Center><div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-brand text-white"><Lock /></div><h1 className="mb-6 text-3xl font-bold">Admin login</h1>
      <form onSubmit={go} className={`${card} space-y-4 text-left`}><Field label="Email"><input className={inp} type="email" value={e} onChange={(x) => setE(x.target.value)} required autoComplete="username" /></Field><Field label="Password"><input className={inp} type="password" value={p} onChange={(x) => setP(x.target.value)} required autoComplete="current-password" /></Field>
        {err && <p className="text-sm text-accent" role="alert">{err}</p>}<button disabled={busy} className={`${solid} w-full !py-3`}>{busy ? <Loader2 className="animate-spin" size={18} /> : null} Sign in</button></form></Center>
  )
}

const money = (k, cur) => (cur === 'USD' ? `$${(k / 100).toFixed(2)}` : naira(k))
const dayKey = (d) => new Date(d).toISOString().slice(0, 10)
const ago = (d) => { const s = (Date.now() - new Date(d)) / 1000; return s < 3600 ? `${Math.max(1, Math.round(s / 60))}m ago` : s < 86400 ? `${Math.round(s / 3600)}h ago` : s < 7 * 86400 ? `${Math.round(s / 86400)}d ago` : new Date(d).toLocaleDateString() }
const Chips = ({ value, set, options }) => (
  <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]" role="group">
    {options.map(([k, l]) => <button key={k} type="button" onClick={() => set(k)} aria-pressed={value === k} className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${value === k ? 'bg-brand text-white' : 'border border-black/15 bg-white'}`}>{l}</button>)}
  </div>
)
// Bottom sheet on phones, side panel on big screens.
function Sheet({ title, onClose, children }) {
  useEffect(() => { const k = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); document.body.style.overflow = 'hidden'; return () => { window.removeEventListener('keydown', k); document.body.style.overflow = '' } }, [])
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={title}>
      <button className="absolute inset-0 bg-black/40" onClick={onClose} aria-label="Close" />
      <div className="absolute inset-x-0 bottom-0 flex max-h-[92dvh] flex-col rounded-t-3xl bg-cream shadow-2xl md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[440px] md:rounded-none">
        <div className="flex justify-center pt-3 md:hidden" aria-hidden="true"><div className="h-1.5 w-10 rounded-full bg-black/20" /></div>
        <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-1 md:pt-4"><h2 className="min-w-0 truncate text-lg font-bold">{title}</h2><button onClick={onClose} className="grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-black/5" aria-label="Close"><X size={20} /></button></div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </div>
  )
}
const api = async (action, order_id, extra) => {
  const { data: { session } } = await supabase.auth.getSession()
  return fetch('/api/admin', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${session?.access_token}` }, body: JSON.stringify({ action, order_id, ...extra }) })
    .then((r) => r.json()).catch(() => ({ error: 'Network error. Try again.' }))
}

function Overview({ go, openOrder }) {
  const [raw, setRaw] = useState(null), [range, setRange] = useState('30')
  useEffect(() => {
    const c = (q) => q.select('*', { count: 'exact', head: true })
    const since = new Date(Date.now() - 30 * 864e5).toISOString()
    Promise.all([
      c(supabase.from('products')).eq('status', 'published'), c(supabase.from('products')).eq('status', 'draft'),
      supabase.from('orders').select('id,order_number,email,total_kobo,currency,status,created_at,paid_at,order_items(title_snapshot,price_kobo_snapshot)').order('created_at', { ascending: false }).limit(2000),
      c(supabase.from('newsletter_subscribers')), c(supabase.from('contact_messages')).gte('created_at', since),
    ]).then(([a, b, o, sub, msg]) => setRaw({ pub: a.count || 0, draft: b.count || 0, orders: o.data || [], subs: sub.count || 0, msgs: msg.count || 0 }))
  }, [])
  if (!raw) return <Skel />
  const days = range === 'all' ? null : Number(range)
  const inRange = (x) => !days || Date.now() - new Date(x.paid_at || x.created_at) < days * 864e5
  const all = raw.orders.filter(inRange), paid = all.filter((x) => x.status === 'paid'), ngn = paid.filter((x) => x.currency !== 'USD'), usd = paid.filter((x) => x.currency === 'USD')
  const sum = (l) => l.reduce((s, x) => s + x.total_kobo, 0)
  const tried = all.filter((x) => x.status === 'paid' || x.status === 'pending' || x.status === 'failed').length
  const conv = tried ? Math.round((paid.length / tried) * 100) : 0
  const today = raw.orders.filter((x) => x.status === 'paid' && x.currency !== 'USD' && dayKey(x.paid_at || x.created_at) === dayKey(Date.now()))
  // chart: daily for 7/30 days, weekly beyond
  const n = days && days <= 30 ? days : 12, step = days && days <= 30 ? 1 : 7
  const buckets = [...Array(n)].map((_, i) => ({ from: Date.now() - (n - i) * step * 864e5, v: 0 }))
  for (const x of ngn) { const t = new Date(x.paid_at || x.created_at).getTime(); const b = buckets.find((k, i) => t >= k.from && (i === n - 1 || t < buckets[i + 1].from)); if (b) b.v += x.total_kobo }
  const max = Math.max(1, ...buckets.map((b) => b.v))
  const top = {}; for (const o of paid) for (const it of o.order_items || []) { const t = (top[it.title_snapshot] ||= { n: 0, k: 0 }); t.n++; if (o.currency !== 'USD') t.k += it.price_kobo_snapshot || 0 }
  const best = Object.entries(top).sort((x, y) => y[1].k - x[1].k || y[1].n - x[1].n).slice(0, 5)
  const stuck = raw.orders.filter((x) => x.status === 'pending' && Date.now() - new Date(x.created_at) < 3 * 864e5).length
  const stat = (label, value, sub) => <div className={card}><p className="text-xs font-semibold uppercase tracking-wide opacity-60">{label}</p><p className="mt-1 break-words text-xl font-bold sm:text-2xl">{value}</p>{sub && <p className="mt-0.5 text-xs opacity-60">{sub}</p>}</div>
  return (
    <div className="space-y-4">
      <div className="rounded-3xl bg-brand p-5 text-white shadow-lg">
        <p className="text-sm opacity-80">Today</p>
        <p className="mt-1 text-3xl font-bold">{naira(sum(today))}</p>
        <p className="mt-1 text-sm opacity-80">{today.length} sale{today.length === 1 ? '' : 's'} today · {naira(sum(ngn))}{usd.length ? ` + $${(sum(usd) / 100).toFixed(2)}` : ''} {days ? `in the last ${days} days` : 'all time'}</p>
      </div>
      <Chips value={range} set={setRange} options={[['7', '7 days'], ['30', '30 days'], ['90', '90 days'], ['all', 'All time']]} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stat('Revenue', naira(sum(ngn)), usd.length ? `+ $${(sum(usd) / 100).toFixed(2)} from abroad` : null)}
        {stat('Paid orders', paid.length)}
        {stat('Average order', naira(ngn.length ? Math.round(sum(ngn) / ngn.length / 100) * 100 : 0))}
        {stat('Checkout success', `${conv}%`, `${paid.length} of ${tried} who started paying`)}
      </div>
      <div className={card}>
        <p className="mb-3 font-semibold">Sales {step === 1 ? 'per day' : 'per week'} (₦)</p>
        <div className="flex h-36 items-end gap-[3px]" role="img" aria-label={`Sales chart. Total ${naira(sum(ngn))}.`}>
          {buckets.map((b, i) => <div key={i} className="flex h-full min-w-0 flex-1 flex-col justify-end" title={`${new Date(b.from + step * 864e5 - 1).toLocaleDateString()}: ${naira(b.v)}`}><div className="rounded-t bg-brand" style={{ height: `${(b.v / max) * 100}%`, minHeight: b.v ? 4 : 2, opacity: b.v ? 1 : 0.12 }} /></div>)}
        </div>
        <div className="mt-1 flex justify-between text-xs opacity-60"><span>{new Date(buckets[0].from + step * 864e5).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span><span>Today</span></div>
      </div>
      {stuck > 0 && <button onClick={() => go('orders', 'pending')} className={`${card} flex w-full items-center gap-3 border-amber-300 bg-amber-50 text-left`}><Clock className="shrink-0 text-amber-700" size={20} /><span className="min-w-0 flex-1 text-sm"><b>{stuck} unpaid checkout{stuck === 1 ? '' : 's'}</b> in the last 3 days. Paid ones are picked up automatically every 2 minutes.</span><ChevronRight size={18} className="shrink-0 opacity-50" /></button>}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className={card}><p className="mb-3 font-semibold">Best sellers</p>{best.length ? <ol className="space-y-3">{best.map(([t, v], i) => <li key={t} className="flex items-center gap-3"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-green-50 text-xs font-bold text-brand">{i + 1}</span><span className="min-w-0 flex-1 truncate text-sm">{t}</span><span className="shrink-0 text-right text-sm"><b>{naira(v.k)}</b><span className="block text-xs opacity-60">{v.n} sold</span></span></li>)}</ol> : <p className="text-sm opacity-70">No sales in this period yet.</p>}</div>
        <div className={card}><div className="mb-3 flex items-center justify-between"><p className="font-semibold">Latest sales</p><button className="min-h-11 text-sm font-semibold text-brand" onClick={() => go('orders')}>All orders</button></div>{paid.length ? <ul className="-mx-2">{paid.slice(0, 6).map((o) => <li key={o.id}><button onClick={() => openOrder(o.id)} className="flex w-full items-center justify-between gap-3 rounded-xl px-2 py-2 text-left hover:bg-black/5"><span className="min-w-0 truncate text-sm">{o.email}<span className="block text-xs opacity-60">{ago(o.paid_at || o.created_at)}</span></span><b className="shrink-0 text-sm">{money(o.total_kobo, o.currency)}</b></button></li>)}</ul> : <p className="text-sm opacity-70">No sales in this period yet.</p>}</div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <button onClick={() => go('products')} className={`${card} text-left`}><p className="text-xs font-semibold uppercase tracking-wide opacity-60">Live products</p><p className="mt-1 text-xl font-bold">{raw.pub}</p>{raw.draft > 0 && <p className="text-xs text-amber-700">+{raw.draft} draft{raw.draft === 1 ? '' : 's'}</p>}</button>
        <button onClick={() => go('subscribers')} className={`${card} text-left`}><p className="text-xs font-semibold uppercase tracking-wide opacity-60">Subscribers</p><p className="mt-1 text-xl font-bold">{raw.subs}</p></button>
      </div>
      {raw.msgs > 0 && <button onClick={() => go('messages')} className={`${card} flex w-full items-center gap-3 text-left`}><Mail className="shrink-0 text-brand" size={20} /><span className="flex-1 text-sm"><b>{raw.msgs} message{raw.msgs === 1 ? '' : 's'}</b> from customers in the last 30 days</span><ChevronRight size={18} className="opacity-50" /></button>}
    </div>
  )
}
const Skel = () => <div className="space-y-3" aria-label="Loading" role="status">{[0, 1, 2].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-black/5" />)}</div>

function Subscribers() {
  const [list, setList] = useState(null), [f, setF] = useState({ subject: '', body: '' }), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false)
  useEffect(() => { supabase.from('newsletter_subscribers').select('email,created_at').order('created_at', { ascending: false }).then(({ data }) => setList(data || [])) }, [])
  const csv = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['email,subscribed\n' + (list || []).map((r) => `${r.email},${r.created_at}`).join('\n')], { type: 'text/csv' })); a.download = 'subscribers.csv'; a.click() }
  async function send(test) {
    if (!test && !confirm(`Send this email to all ${list.length} subscribers?`)) return
    setBusy(true); setMsg('')
    const { data: { session } } = await supabase.auth.getSession()
    const r = await fetch('/api/broadcast', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ ...f, test: test ? session.user.email : undefined }) }).then((x) => x.json()).catch(() => ({ error: 'Network error. Try again.' }))
    setMsg(r.error || (test ? `Test sent to ${session.user.email}.` : `Sent to ${r.sent} subscriber${r.sent === 1 ? '' : 's'}${r.failed ? `, ${r.failed} failed` : ''}.`))
    setBusy(false)
  }
  return (
    <div><Head title="Newsletter" sub={list ? `${list.length} subscriber${list.length === 1 ? '' : 's'}` : 'Loading…'}>{list?.length > 0 && <button className={outline} onClick={csv}><Upload size={16} className="rotate-180" /> Export CSV</button>}</Head>
      <div className={`${card} space-y-4`}>
        <p className="font-semibold">Send an update</p>
        <Field label="Subject"><input className={inp} value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} placeholder="New book: The Wealth Habit" /></Field>
        <Field label="Message" hint="Plain text. Leave a blank line between paragraphs. Links are clickable. An unsubscribe link is added automatically."><textarea className={inp} rows={8} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field>
        <div className="flex flex-wrap gap-2"><button disabled={busy || !f.subject || !f.body} onClick={() => send(true)} className={outline}>Send me a test</button><button disabled={busy || !f.subject || !f.body || !list?.length} onClick={() => send(false)} className={solid}>{busy ? <Loader2 className="animate-spin" size={16} /> : <Mail size={16} />} Send to all subscribers</button></div>
        {msg && <p className="rounded-xl bg-green-50 p-3 text-sm" role="status">{msg}</p>}
      </div>
      <div className="mt-5 divide-y divide-black/10 rounded-2xl border border-black/10 bg-white">
        {list?.length === 0 && <Empty icon={Mail} text="No subscribers yet. The sign-up box is on the home page and in the footer." />}
        {list?.map((r) => <div key={r.email} className="flex flex-wrap justify-between gap-2 p-4 text-sm"><span className="min-w-0 truncate font-medium">{r.email}</span><span className="opacity-70">{new Date(r.created_at).toLocaleDateString()}</span></div>)}
      </div>
    </div>
  )
}

// Install the admin as its own app on the phone (opens straight to /admin).
function useAdminApp() {
  const [ev, setEv] = useState(null)
  useEffect(() => {
    const link = document.querySelector('link[rel="manifest"]'), prev = link?.getAttribute('href')
    link?.setAttribute('href', '/admin.webmanifest')
    const title = document.querySelector('meta[name="apple-mobile-web-app-title"]'), prevT = title?.getAttribute('content')
    title?.setAttribute('content', 'Shop Admin')
    // iPhone takes the home-screen icon from this tag, so the admin keeps its own icon, not My Library's.
    const touch = document.querySelector('link[rel="apple-touch-icon"]'), prevI = touch?.getAttribute('href')
    touch?.setAttribute('href', '/brand/admin-icon-180.png')
    const on = (e) => { e.preventDefault(); setEv(e) }
    window.addEventListener('beforeinstallprompt', on)
    return () => { window.removeEventListener('beforeinstallprompt', on); prev && link?.setAttribute('href', prev); prevT && title?.setAttribute('content', prevT); prevI && touch?.setAttribute('href', prevI) }
  }, [])
  return ev ? async () => { ev.prompt(); await ev.userChoice; setEv(null) } : null
}

const Pick = ({ icon: I, label, file, current, accept, onPick }) => (
  <label className="flex items-center gap-3 rounded-xl border-2 border-dashed border-black/25 bg-cream p-4 transition hover:border-brand hover:bg-green-50">
    <I className="shrink-0 text-brand" /><span className="min-w-0 flex-1 text-sm"><b className="block">{label}</b><span className="block truncate opacity-70">{file ? file.name : current || 'No file chosen yet'}</span></span>
    <span className={`${outline} pointer-events-none shrink-0`}><Upload size={16} /> Choose</span><input type="file" accept={accept} className="sr-only" onChange={(e) => onPick(e.target.files[0])} />
  </label>
)

// ---------- Course builder: modules and lessons with video links ----------
const newLesson = (module = '') => ({ key: Math.random().toString(36).slice(2), module, title: '', video_url: '', duration_min: '', notes: '', is_preview: false })
function LessonCard({ l, i, n, modules, set, move, remove }) {
  const [open, setOpen] = useState(!l.id)
  const [peek, setPeek] = useState(false)
  const src = videoSource(l.video_url)
  const bad = l.video_url && !src
  return (
    <li className="rounded-2xl border border-black/10 bg-white">
      <div className="flex items-center gap-2 p-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-green-50 text-sm font-bold text-brand">{i + 1}</span>
        <button type="button" onClick={() => setOpen(!open)} className="min-w-0 flex-1 text-left">
          <span className="line-clamp-2 block font-semibold leading-snug">{l.title || 'New lesson'}</span>
          <span className="block truncate text-xs opacity-60">{[l.module, src ? hostName[src.host] : 'No video yet', l.duration_min ? `${l.duration_min} min` : '', l.is_preview ? 'Free preview' : ''].filter(Boolean).join(' · ')}</span>
        </button>
        <div className="flex shrink-0">
          <button type="button" onClick={() => move(-1)} disabled={i === 0} className="grid h-10 w-9 place-items-center rounded-lg hover:bg-black/5 disabled:opacity-25" aria-label="Move up"><ArrowUp size={16} /></button>
          <button type="button" onClick={() => move(1)} disabled={i === n - 1} className="grid h-10 w-9 place-items-center rounded-lg hover:bg-black/5 disabled:opacity-25" aria-label="Move down"><ArrowDown size={16} /></button>
          <button type="button" onClick={() => setOpen(!open)} className="grid h-10 w-9 place-items-center rounded-lg hover:bg-black/5" aria-label={open ? 'Collapse' : 'Edit lesson'}><ChevronDown size={18} className={`transition ${open ? 'rotate-180' : ''}`} /></button>
        </div>
      </div>
      {open && (
        <div className="space-y-3 border-t border-black/10 p-3 sm:p-4">
          <Field label="Lesson title"><input className={inp} value={l.title} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. Why most people never start investing" /></Field>
          <Field label="Module" hint="Lessons with the same module name are grouped together. Leave empty for a simple list.">
            <input className={inp} list="eds-modules" value={l.module || ''} onChange={(e) => set({ module: e.target.value })} placeholder="e.g. Module 1: The basics" />
          </Field>
          <Field label="Video link" hint="Paste a Bunny Stream, YouTube, Vimeo or MP4 link.">
            <input className={`${inp} ${bad ? '!border-accent' : ''}`} inputMode="url" value={l.video_url || ''} onChange={(e) => set({ video_url: e.target.value })} placeholder="https://…" />
          </Field>
          {bad && <p className="text-sm text-accent">That link doesn't look like a video. Copy the link from Bunny, YouTube or Vimeo again.</p>}
          {src && <div className="text-sm"><span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-3 py-1 font-semibold text-brand"><CheckCircle2 size={14} /> {hostName[src.host]} video</span>{src.host === 'youtube' && <span className="ml-2 opacity-70">Anyone with a YouTube link can share it. Use Bunny for paid lessons.</span>}
            <button type="button" onClick={() => setPeek(!peek)} className="ml-2 font-semibold text-brand underline-offset-4 hover:underline">{peek ? 'Hide preview' : 'Preview'}</button>
            {peek && <div className="mt-2 aspect-video overflow-hidden rounded-xl bg-black">{src.kind === 'video' ? <video src={src.url} controls playsInline className="h-full w-full" /> : <iframe src={src.url} title="Preview" className="h-full w-full" allow="encrypted-media; fullscreen; picture-in-picture" allowFullScreen />}</div>}
          </div>}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Length (minutes)"><input className={inp} type="number" min="0" inputMode="numeric" value={l.duration_min ?? ''} onChange={(e) => set({ duration_min: e.target.value })} /></Field>
            <label className="flex items-end gap-2 pb-3 text-sm font-medium"><input type="checkbox" className="h-5 w-5 shrink-0" checked={!!l.is_preview} onChange={(e) => set({ is_preview: e.target.checked })} /> Free preview</label>
          </div>
          <Field label="Notes for students" hint="Optional. Links you paste here are clickable for buyers."><textarea className={inp} rows={3} value={l.notes || ''} onChange={(e) => set({ notes: e.target.value })} /></Field>
          <button type="button" onClick={remove} className={danger}><Trash2 size={16} /> Remove lesson</button>
        </div>
      )}
      <datalist id="eds-modules">{modules.map((m) => <option key={m} value={m} />)}</datalist>
    </li>
  )
}
function CourseBuilder({ lessons, setLessons }) {
  const modules = [...new Set(lessons.map((l) => l.module).filter(Boolean))]
  const upd = (i, patch) => setLessons(lessons.map((l, j) => (j === i ? { ...l, ...patch } : l)))
  const move = (i, d) => { const a = [...lessons]; const [x] = a.splice(i, 1); a.splice(i + d, 0, x); setLessons(a) }
  const total = lessons.reduce((t, l) => t + (Number(l.duration_min) || 0), 0)
  return (
    <div className={`${card} space-y-3`}>
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-lg font-bold">Course lessons</h2><p className="text-sm opacity-60">{lessons.length} lesson{lessons.length === 1 ? '' : 's'}{total ? ` · ${total} min` : ''}{modules.length ? ` · ${modules.length} module${modules.length === 1 ? '' : 's'}` : ''}</p></div></div>
      {lessons.length === 0 && <p className="rounded-xl bg-green-50 p-4 text-sm">Add your first lesson. For each one, paste the video link from Bunny Stream (best for paid courses), YouTube or Vimeo. Tick <b>Free preview</b> on one or two lessons so visitors can try before they buy.</p>}
      <ul className="space-y-2">{lessons.map((l, i) => <LessonCard key={l.id || l.key} l={l} i={i} n={lessons.length} modules={modules} set={(p) => upd(i, p)} move={(d) => move(i, d)} remove={() => confirm('Remove this lesson?') && setLessons(lessons.filter((_, j) => j !== i))} />)}</ul>
      <button type="button" onClick={() => setLessons([...lessons, newLesson(lessons[lessons.length - 1]?.module || '')])} className={`${outline} w-full !py-3`}><Plus size={18} /> Add lesson</button>
    </div>
  )
}
async function saveLessons(productId, lessons) {
  const { data: old } = await supabase.from('course_lessons').select('id').eq('product_id', productId)
  const keep = new Set(lessons.filter((l) => l.id).map((l) => l.id))
  const gone = (old || []).map((r) => r.id).filter((id) => !keep.has(id))
  if (gone.length) { const { error } = await supabase.from('course_lessons').delete().in('id', gone); if (error) throw error }
  const rows = lessons.map((l, i) => ({ ...(l.id ? { id: l.id } : {}), product_id: productId, module: l.module?.trim() || null, title: l.title.trim() || `Lesson ${i + 1}`, video_url: l.video_url?.trim() || null, duration_min: l.duration_min === '' || l.duration_min == null ? null : Math.round(Number(l.duration_min)), notes: l.notes?.trim() || null, is_preview: !!l.is_preview, sort_order: i }))
  const withId = rows.filter((r) => r.id), fresh = rows.filter((r) => !r.id)
  if (withId.length) { const { error } = await supabase.from('course_lessons').upsert(withId); if (error) throw error }
  if (fresh.length) { const { error } = await supabase.from('course_lessons').insert(fresh); if (error) throw error }
}

function ProductForm({ p, done }) {
  const [f, setF] = useState(p || { title: '', slug: '', subtitle: '', description: '', product_type: 'ebook', status: 'draft', is_featured: false, cover_image_url: '', delivery: 'reader' })
  const [price, setPrice] = useState(p ? p.price_kobo / 100 : ''), [cmp, setCmp] = useState(p?.compare_at_price_kobo ? p.compare_at_price_kobo / 100 : '')
  const [usd, setUsd] = useState(p?.price_usd_cents != null ? p.price_usd_cents / 100 : ''), [cmpUsd, setCmpUsd] = useState(p?.compare_at_price_usd_cents != null ? p.compare_at_price_usd_cents / 100 : '')
  const [cover, setCover] = useState(null), [pdf, setPdf] = useState(null), [curPdf, setCurPdf] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const [lessons, setLessons] = useState(p ? null : [])
  const isCourse = f.product_type === 'course'
  useEffect(() => {
    if (!p) return
    supabase.from('product_files').select('file_name').eq('product_id', p.id).limit(1).then(({ data }) => setCurPdf(data?.[0]?.file_name || ''))
    supabase.from('course_lessons').select('*').eq('product_id', p.id).order('sort_order').order('created_at').then(({ data }) => setLessons(data || []))
  }, [])
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const coverUrl = cover ? URL.createObjectURL(cover) : f.cover_image_url
  async function save(e) {
    e.preventDefault(); setBusy(true); setErr('')
    try {
      if (f.status === 'published') {
        if (isCourse && !(lessons || []).some((l) => videoSource(l.video_url))) throw new Error('Add at least one lesson with a video link before publishing.')
        if (!isCourse && !pdf && !curPdf) throw new Error('Upload the product file before publishing.')
      }
      const row = { title: f.title.trim(), slug: f.slug || slugify(f.title), subtitle: f.subtitle || null, description: f.description || null, product_type: f.product_type, price_kobo: Math.round(Number(price || 0) * 100), compare_at_price_kobo: cmp ? Math.round(Number(cmp) * 100) : null, price_usd_cents: usd === '' ? null : Math.round(Number(usd) * 100), compare_at_price_usd_cents: cmpUsd === '' ? null : Math.round(Number(cmpUsd) * 100), status: f.status, is_featured: f.is_featured, cover_image_url: f.cover_image_url || null, updated_at: new Date().toISOString(), delivery: isCourse ? 'course' : f.delivery === 'course' ? 'reader' : f.delivery || 'download' }
      if (cover) row.cover_image_url = supabase.storage.from('covers').getPublicUrl(await up('covers', await shrink(cover))).data.publicUrl
      const { data, error } = await (p ? supabase.from('products').update(row).eq('id', p.id) : supabase.from('products').insert(row)).select().single()
      if (error) throw new Error(/duplicate|unique/i.test(error.message) ? 'Another product already uses this title. Change the title a little.' : error.message)
      if (isCourse && lessons) await saveLessons(data.id, lessons)
      if (pdf && !isCourse) {
        const path = await up('product-files', pdf)
        await supabase.from('product_files').delete().eq('product_id', data.id)
        const { error: e2 } = await supabase.from('product_files').insert({ product_id: data.id, file_path: path, file_name: pdf.name })
        if (e2) throw e2
      }
      done()
    } catch (x) { setErr(x.message || 'Save failed') }
    setBusy(false)
  }
  return (
    <form onSubmit={save}>
      <button type="button" onClick={() => done(true)} className="mb-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand"><ArrowLeft size={16} /> Products</button>
      <Head title={p ? 'Edit product' : 'New product'} />
      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0 space-y-4">
          <div className={`${card} space-y-4`}>
            <fieldset><legend className="mb-1.5 block text-sm font-semibold">What are you selling?</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[['ebook', BookOpen, 'Ebook'], ['course', Video, 'Video course'], ['template', FileText, 'Template'], ['guide', FileText, 'Guide']].map(([t, I, l]) => (
                <button key={t} type="button" onClick={() => setF({ ...f, product_type: t, delivery: t === 'course' ? 'course' : f.delivery === 'course' ? (t === 'template' ? 'download' : 'reader') : f.delivery })} aria-pressed={f.product_type === t} className={`flex min-h-12 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold ${f.product_type === t ? 'border-brand bg-green-50 text-brand' : 'border-black/15 bg-white'}`}><I size={16} /> {l}</button>
              ))}</div>
            </fieldset>
            <Field label="Title"><input className={inp} value={f.title} onChange={set('title')} required /></Field>
            <Field label="Subtitle" hint="Optional line under the title"><input className={inp} value={f.subtitle || ''} onChange={set('subtitle')} /></Field>
            <Field label="Description" hint={isCourse ? 'Who it is for and what they will be able to do after the course.' : undefined}><textarea className={inp} rows={6} value={f.description || ''} onChange={set('description')} /></Field>
          </div>
          {isCourse && (lessons ? <CourseBuilder lessons={lessons} setLessons={setLessons} /> : <Skel />)}
          <div className={`${card} space-y-4`}>
            <h2 className="text-lg font-bold">Price</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Price (₦)" hint={price !== '' ? `Shows as ${naira(Math.round(Number(price) * 100))}` : '0 = free'}><input className={inp} type="number" min="0" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} required /></Field>
              <Field label="Old price (₦)" hint="Optional, crossed out"><input className={inp} type="number" min="0" inputMode="decimal" value={cmp} onChange={(e) => setCmp(e.target.value)} /></Field>
              <Field label="Price (USD)" hint="Buyers abroad. Empty = ₦ for all"><input className={inp} type="number" min="0" step="0.01" inputMode="decimal" value={usd} onChange={(e) => setUsd(e.target.value)} /></Field>
              <Field label="Old price (USD)" hint="Optional"><input className={inp} type="number" min="0" step="0.01" inputMode="decimal" value={cmpUsd} onChange={(e) => setCmpUsd(e.target.value)} /></Field>
            </div>
          </div>
          <div className={`${card} space-y-3`}>
            <h2 className="text-lg font-bold">Files</h2>
            <Pick icon={ImageIcon} label="Cover image" accept="image/*" file={cover} current={f.cover_image_url && 'Current cover is set'} onPick={setCover} />
            {!isCourse && <Pick icon={FileText} label="Product file (PDF or ZIP)" accept="application/pdf,application/zip,.zip" file={pdf} current={curPdf} onPick={setPdf} />}
          </div>
        </div>
        <aside className="min-w-0 space-y-4">
          <div className={`${card} space-y-4`}>
            <Field label="Status"><select className={inp} value={f.status} onChange={set('status')}><option value="draft">Draft (hidden)</option><option value="published">Published (live)</option><option value="archived">Archived</option></select></Field>
            {!isCourse && <Field label="How buyers get it" hint="Read online keeps the file private."><select className={inp} value={f.delivery === 'course' ? 'reader' : f.delivery || 'download'} onChange={set('delivery')}><option value="download">Download only</option><option value="reader">Read online only</option><option value="both">Read online + download</option></select></Field>}
            {isCourse && <p className="rounded-xl bg-green-50 p-3 text-sm">Buyers watch the course in their library. Videos are never downloadable from the site.</p>}
            <label className="flex min-h-11 items-center gap-2 text-sm font-medium"><input type="checkbox" className="h-5 w-5" checked={!!f.is_featured} onChange={set('is_featured')} /> Feature on the home page</label>
          </div>
          <div className={card}><p className="mb-3 text-sm font-semibold">Shop preview</p>
            <div className="overflow-hidden rounded-xl border border-black/10"><div className="aspect-[4/3]"><Cover p={{ title: f.title || 'Your title', product_type: f.product_type, cover_image_url: coverUrl }} sizes="300px" /></div><div className="p-3"><p className="font-serif leading-snug">{f.title || 'Your title'}</p><p className="mt-1 font-semibold">{naira(Math.round(Number(price || 0) * 100))}</p></div></div></div>
        </aside>
      </div>
      <div className="sticky bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-10 mt-4 flex items-center gap-2 rounded-2xl border border-black/10 bg-white/95 p-2 shadow-lg backdrop-blur md:bottom-4">
        <button disabled={busy} className={`${solid} flex-1 !py-3 sm:flex-none`}>{busy ? <Loader2 className="animate-spin" size={16} /> : <CheckCircle2 size={16} />} {busy ? 'Saving…' : 'Save'}</button>
        <button type="button" onClick={() => done(true)} className={`${outline} !py-3`}>Cancel</button>
        {err && <p className="min-w-0 flex-1 text-sm text-accent" role="alert">{err}</p>}
      </div>
    </form>
  )
}

function Products({ initialEdit }) {
  const [list, setList] = useState(null), [edit, setEdit] = useState(initialEdit || null), [q, setQ] = useState(''), [st, setSt] = useState('all'), [ty, setTy] = useState('all')
  const load = () => supabase.from('products').select('*').order('created_at', { ascending: false }).then(({ data }) => setList(data || []))
  useEffect(() => { load() }, [])
  async function del(p) {
    if (!confirm(`Delete "${p.title}"? This cannot be undone.`)) return
    const { error } = await supabase.from('products').delete().eq('id', p.id)
    if (error) { await supabase.from('products').update({ status: 'archived' }).eq('id', p.id); alert('This product has orders, so it was archived instead.') }
    load()
  }
  async function flip(p) {
    const status = p.status === 'published' ? 'draft' : 'published'
    if (status === 'published') {
      const ok = p.product_type === 'course'
        ? (await supabase.from('course_lessons').select('id', { count: 'exact', head: true }).eq('product_id', p.id).not('video_url', 'is', null)).count
        : (await supabase.from('product_files').select('id', { count: 'exact', head: true }).eq('product_id', p.id)).count
      if (!ok) { alert(p.product_type === 'course' ? 'Add at least one lesson with a video first (tap Edit).' : 'Upload the product file first (tap Edit).'); return }
    }
    await supabase.from('products').update({ status, updated_at: new Date().toISOString() }).eq('id', p.id); load()
  }
  if (edit) return <ProductForm p={edit === 'new' ? null : edit} done={(cancel) => { setEdit(null); if (!cancel) load() }} />
  const needle = q.trim().toLowerCase()
  const shown = list?.filter((p) => (st === 'all' || p.status === st) && (ty === 'all' || p.product_type === ty) && (!needle || p.title.toLowerCase().includes(needle)))
  const count = (s) => list?.filter((p) => p.status === s).length || 0
  return (
    <div>
      <Head title="Products" sub={list ? `${count('published')} live · ${count('draft')} draft${count('draft') === 1 ? '' : 's'}` : ''}><button className={solid} onClick={() => setEdit('new')}><Plus size={18} /> Add product</button></Head>
      <div className="relative mb-3"><Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 opacity-50" /><input className={`${inp} !pl-11`} type="search" placeholder="Search products" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="mb-2"><Chips value={st} set={setSt} options={[['all', 'All'], ['published', 'Live'], ['draft', 'Drafts'], ['archived', 'Archived']]} /></div>
      <div className="mb-4"><Chips value={ty} set={setTy} options={[['all', 'All types'], ['ebook', 'Ebooks'], ['course', 'Courses'], ['template', 'Templates'], ['guide', 'Guides']]} /></div>
      {!list && <Skel />}
      {shown?.length === 0 && <div className={card}><Empty icon={Package} text="No products here." /></div>}
      <ul className="grid gap-3 sm:grid-cols-2">
        {shown?.map((p) => (
          <li key={p.id} className="flex gap-3 rounded-2xl border border-black/10 bg-white p-3">
            <button onClick={() => setEdit(p)} className="h-20 w-16 shrink-0 overflow-hidden rounded-xl" aria-label={`Edit ${p.title}`}><Cover p={p} sizes="64px" /></button>
            <div className="flex min-w-0 flex-1 flex-col">
              <button onClick={() => setEdit(p)} className="text-left"><p className="line-clamp-2 font-semibold leading-snug">{p.title}</p></button>
              <p className="mt-0.5 text-xs opacity-60">{({ ebook: 'Ebook', course: 'Course', template: 'Template', guide: 'Guide' })[p.product_type] || p.product_type} · {p.price_kobo ? naira(p.price_kobo) : 'Free'}</p>
              <div className="mt-auto flex items-center gap-1 pt-2">
                <button onClick={() => flip(p)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${tone[p.status] || tone.draft}`} title={p.status === 'published' ? 'Tap to hide' : 'Tap to publish'}>{p.status === 'published' ? 'Live' : p.status === 'draft' ? 'Draft · publish' : 'Archived'}</button>
                <span className="flex-1" />
                {p.status === 'published' && <a className="grid h-10 w-10 place-items-center rounded-lg hover:bg-black/5" href={`/shop/${p.slug}`} target="_blank" rel="noreferrer" aria-label="View in shop"><ExternalLink size={16} /></a>}
                <button className="grid h-10 w-10 place-items-center rounded-lg hover:bg-black/5" onClick={() => setEdit(p)} aria-label={`Edit ${p.title}`}><Pencil size={16} /></button>
                <button className="grid h-10 w-10 place-items-center rounded-lg text-accent hover:bg-red-50" onClick={() => del(p)} aria-label={`Delete ${p.title}`}><Trash2 size={16} /></button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

// ---------- Orders ----------
function OrderSheet({ id, onClose, changed }) {
  const [o, setO] = useState(null), [msg, setMsg] = useState(null), [busy, setBusy] = useState('')
  const load = () => supabase.from('orders').select('*,order_items(title_snapshot,price_kobo_snapshot),payments(reference,status,channel,raw,paid_at)').eq('id', id).single().then(({ data }) => setO(data))
  useEffect(() => { load() }, [id])
  const run = async (action) => {
    if (action === 'markpaid' && !confirm('Only do this if you have confirmed the money arrived in your Flutterwave account. Mark as paid and email the buyer?')) return
    if (action === 'delete' && !confirm(`Delete order ${o.order_number}${o.status === 'paid' ? ' (it is PAID: it will disappear from your sales)' : ''}? This cannot be undone.`)) return
    setBusy(action); setMsg(null)
    const r = await api(action, id)
    if (r.deleted) { changed?.(); onClose(); return }
    setMsg(r.error ? { bad: true, t: r.error } : { t: r.message }); setBusy('')
    await load(); changed?.()
  }
  const pay = o?.payments?.[0], reason = pay?.raw?.detail?.reason || pay?.raw?.detail?.first?.message
  return (
    <Sheet title={o ? o.order_number : 'Order'} onClose={onClose}>
      {!o ? <Skel /> : (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3"><p className="text-2xl font-bold">{money(o.total_kobo, o.currency)}</p><Badge s={o.status === 'pending' ? 'unpaid' : o.status} /></div>
          <div className={`${card} space-y-1 text-sm`}>
            <p className="flex items-center justify-between gap-2"><span className="min-w-0 truncate font-semibold">{o.email}</span><button onClick={() => { navigator.clipboard?.writeText(o.email); setMsg({ t: 'Email copied.' }) }} className="grid h-10 w-10 shrink-0 place-items-center rounded-lg hover:bg-black/5" aria-label="Copy email"><Copy size={16} /></button></p>
            {o.full_name && <p className="opacity-70">{o.full_name}</p>}
            <p className="opacity-70">Ordered {new Date(o.created_at).toLocaleString()}</p>
            {o.paid_at && <p className="opacity-70">Paid {new Date(o.paid_at).toLocaleString()}{pay?.channel ? ` · ${pay.channel}` : ''}</p>}
          </div>
          <div className={card}><p className="mb-2 text-sm font-semibold">Items</p><ul className="space-y-2">{o.order_items.map((i, n) => <li key={n} className="flex justify-between gap-3 text-sm"><span className="min-w-0">{i.title_snapshot}</span><b className="shrink-0">{money(i.price_kobo_snapshot, o.currency)}</b></li>)}</ul></div>
          {o.status !== 'paid' && <div className={`${card} text-sm`}><p className="font-semibold">Payment</p><p className="mt-1 opacity-75">{pay?.status === 'failed' ? `Failed${reason ? `: ${reason}` : ''}` : 'Not paid yet. The buyer may have left the payment page.'}</p><p className="mt-1 break-all text-xs opacity-50">Ref {pay?.reference}</p></div>}
          {msg && <p className={`rounded-xl p-3 text-sm ${msg.bad ? 'bg-red-50 text-red-800' : 'bg-green-50'}`} role="status">{msg.t}</p>}
          <div className="grid gap-2">
            {o.status === 'paid' && <button disabled={!!busy} onClick={() => run('resend')} className={`${solid} !py-3`}>{busy === 'resend' ? <Loader2 className="animate-spin" size={16} /> : <Send size={16} />} Resend order email</button>}
            {o.status !== 'paid' && <button disabled={!!busy} onClick={() => run('recheck')} className={`${solid} !py-3`}>{busy === 'recheck' ? <Loader2 className="animate-spin" size={16} /> : <RefreshCw size={16} />} Check payment with Flutterwave</button>}
            {o.status !== 'paid' && <button disabled={!!busy} onClick={() => run('markpaid')} className={`${outline} !py-3`}>{busy === 'markpaid' ? <Loader2 className="animate-spin" size={16} /> : <BadgeCheck size={16} />} Mark as paid manually</button>}
            <a href={`mailto:${o.email}?subject=${encodeURIComponent(`Your order ${o.order_number}`)}`} className={`${outline} !py-3`}><Mail size={16} /> Email the buyer</a>
            <button disabled={!!busy} onClick={() => run('delete')} className={`${danger} justify-center !py-3`}>{busy === 'delete' ? <Loader2 className="animate-spin" size={16} /> : <Trash2 size={16} />} Delete order</button>
          </div>
        </div>
      )}
    </Sheet>
  )
}
function Orders({ filter = 'all', openOrder }) {
  const [list, setList] = useState(null), [q, setQ] = useState(''), [st, setSt] = useState(filter), [lim, setLim] = useState(100)
  const load = () => supabase.from('orders').select('id,order_number,email,total_kobo,currency,status,created_at,paid_at').order('created_at', { ascending: false }).limit(lim).then(({ data }) => setList(data || []))
  useEffect(() => { load() }, [lim])
  useEffect(() => { const r = () => load(); window.addEventListener('eds-orders-changed', r); return () => window.removeEventListener('eds-orders-changed', r) }, [lim])
  const needle = q.trim().toLowerCase()
  const shown = list?.filter((o) => (st === 'all' || o.status === st) && (!needle || o.email.includes(needle) || o.order_number.toLowerCase().includes(needle)))
  return (
    <div>
      <Head title="Orders" sub={list ? `${list.filter((o) => o.status === 'paid').length} paid of the latest ${list.length}` : ''} />
      <div className="relative mb-3"><Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 opacity-50" /><input className={`${inp} !pl-11`} type="search" placeholder="Email or order number" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="mb-4"><Chips value={st} set={setSt} options={[['all', 'All'], ['paid', 'Paid'], ['pending', 'Unpaid'], ['failed', 'Failed']]} /></div>
      {!list && <Skel />}
      <div className="overflow-hidden rounded-2xl border border-black/10 bg-white">
        {shown?.length === 0 && <Empty icon={Receipt} text="No orders here." />}
        <ul className="divide-y divide-black/10">{shown?.map((o) => (
          <li key={o.id}><button onClick={() => openOrder(o.id)} className="flex w-full items-center gap-3 p-4 text-left hover:bg-black/[0.03]">
            <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{o.email}</span><span className="block text-xs opacity-60">{o.order_number} · {ago(o.created_at)}</span></span>
            <span className="shrink-0 text-right"><b className="block text-sm">{money(o.total_kobo, o.currency)}</b><Badge s={o.status === 'pending' ? 'unpaid' : o.status} /></span>
          </button></li>
        ))}</ul>
      </div>
      {list?.length === lim && <button onClick={() => setLim(lim + 200)} className={`${outline} mt-4 w-full !py-3`}>Load more</button>}
    </div>
  )
}

// ---------- Customers: everyone who has paid, grouped by email ----------
function Customers() {
  const [rows, setRows] = useState(null), [q, setQ] = useState(''), [sort, setSort] = useState('recent'), [open, setOpen] = useState(null)
  useEffect(() => {
    supabase.from('orders').select('email,full_name,total_kobo,currency,paid_at,order_items(title_snapshot)').eq('status', 'paid').order('paid_at', { ascending: false }).limit(5000).then(({ data }) => {
      const m = {}
      for (const o of data || []) {
        const c = (m[o.email] ||= { email: o.email, name: o.full_name, ngn: 0, usd: 0, orders: 0, last: o.paid_at, items: [] })
        c.orders++; o.currency === 'USD' ? (c.usd += o.total_kobo) : (c.ngn += o.total_kobo); if (!c.name && o.full_name) c.name = o.full_name
        for (const i of o.order_items || []) if (!c.items.includes(i.title_snapshot)) c.items.push(i.title_snapshot)
      }
      setRows(Object.values(m))
    })
  }, [])
  const needle = q.trim().toLowerCase()
  const shown = rows?.filter((c) => !needle || c.email.includes(needle) || (c.name || '').toLowerCase().includes(needle))
    .sort((a, b) => (sort === 'spent' ? b.ngn - a.ngn || b.usd - a.usd : sort === 'orders' ? b.orders - a.orders : new Date(b.last) - new Date(a.last)))
  const csv = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['email,name,orders,spent_ngn,spent_usd,last_purchase,products\n' + rows.map((c) => [c.email, c.name || '', c.orders, c.ngn / 100, c.usd / 100, c.last, c.items.join(' | ')].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n')], { type: 'text/csv' })); a.download = 'customers.csv'; a.click() }
  return (
    <div>
      <Head title="Customers" sub={rows ? `${rows.length} buyer${rows.length === 1 ? '' : 's'}` : ''}>{rows?.length > 0 && <button className={outline} onClick={csv}><Download size={16} /> Export</button>}</Head>
      <div className="relative mb-3"><Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 opacity-50" /><input className={`${inp} !pl-11`} type="search" placeholder="Search by email or name" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="mb-4"><Chips value={sort} set={setSort} options={[['recent', 'Most recent'], ['spent', 'Top spenders'], ['orders', 'Most orders']]} /></div>
      {!rows && <Skel />}
      <div className="overflow-hidden rounded-2xl border border-black/10 bg-white">
        {shown?.length === 0 && <Empty icon={UserRound} text={rows?.length ? 'No match.' : 'No buyers yet. They will appear here after their first purchase.'} />}
        <ul className="divide-y divide-black/10">{shown?.map((c) => (
          <li key={c.email}>
            <button onClick={() => setOpen(open === c.email ? null : c.email)} aria-expanded={open === c.email} className="flex w-full items-center gap-3 p-4 text-left hover:bg-black/[0.03]">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-green-50 font-bold uppercase text-brand">{(c.name || c.email)[0]}</span>
              <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{c.name || c.email}</span><span className="block truncate text-xs opacity-60">{c.name ? `${c.email} · ` : ''}{c.orders} order{c.orders === 1 ? '' : 's'} · {ago(c.last)}</span></span>
              <b className="shrink-0 text-sm">{c.ngn ? naira(c.ngn) : ''}{c.usd ? `${c.ngn ? ' + ' : ''}$${(c.usd / 100).toFixed(2)}` : ''}</b>
            </button>
            {open === c.email && <div className="space-y-2 px-4 pb-4 text-sm"><p className="font-semibold">Bought</p><ul className="list-inside list-disc opacity-80">{c.items.map((t) => <li key={t}>{t}</li>)}</ul><a href={`mailto:${c.email}`} className={`${outline} mt-2`}><Mail size={16} /> Email</a></div>}
          </li>
        ))}</ul>
      </div>
    </div>
  )
}

const plats = ['facebook', 'instagram', 'x', 'linkedin', 'tiktok', 'youtube']
function Settings() {
  const [f, setF] = useState(null), [links, setLinks] = useState({}), [msg, setMsg] = useState('')
  useEffect(() => {
    supabase.from('site_settings').select('*').eq('id', 1).maybeSingle().then(({ data }) => setF(data || {}))
    supabase.from('social_links').select('*').then(({ data }) => setLinks(Object.fromEntries((data || []).map((l) => [l.platform, l.url || '']))))
  }, [])
  if (!f) return <p>Loading…</p>
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function save(e) {
    e.preventDefault(); setMsg('Saving…')
    const { id, ...rest } = f
    const a = await supabase.from('site_settings').upsert({ ...rest, id: 1 })
    const b = await supabase.from('social_links').upsert(plats.map((p) => ({ platform: p, url: links[p] || null, is_active: !!links[p] })))
    refreshSite(); setMsg(a.error || b.error ? (a.error || b.error).message : 'Saved ✓')
  }
  const upVideo = async (file) => { if (!file) return; setMsg('Uploading video…'); try { const path = await up('covers', file); setF((x) => ({ ...x, hero_video_url: supabase.storage.from('covers').getPublicUrl(path).data.publicUrl })); setMsg('Video uploaded. Press Save settings.') } catch (e) { setMsg(e.message) } }
  const T = (k, label, rows, hint) => <Field label={label} hint={hint}>{rows ? <textarea className={inp} rows={rows} value={f[k] || ''} onChange={set(k)} /> : <input className={inp} value={f[k] || ''} onChange={set(k)} />}</Field>
  return (
    <form onSubmit={save} className="space-y-5">
      <div className={`${card} space-y-4`}><h2 className="text-lg font-bold">Store details</h2>{T('site_name', 'Store name')}{T('tagline', 'Tagline', 0, 'Short line shown in the footer')}{T('about', 'About text', 6, 'Shown on the About page')}</div>
      <div className={`${card} space-y-4`}><h2 className="text-lg font-bold">Contact</h2><div className="grid gap-4 sm:grid-cols-2">{T('contact_email', 'Contact email')}{T('contact_phone', 'Contact phone')}</div></div>
      <div className={`${card} space-y-4`}><h2 className="text-lg font-bold">Home page hero</h2>{T('hero_headline', 'Headline')}{T('hero_subtext', 'Sub text', 2)}{T('hero_video_url', 'Background video URL', 0, 'Paste a link, or upload a short MP4 below. Leave empty for the animated background.')}<Pick icon={Upload} label="Upload background video (MP4, 10 to 15 seconds, under 20 MB)" accept="video/mp4,video/webm" file={null} current="Choose a file to upload" onPick={upVideo} /></div>
      <div className={`${card} space-y-4`}><h2 className="text-lg font-bold">Social links</h2><p className="-mt-2 text-sm opacity-60">Leave empty to hide an icon.</p><div className="grid gap-4 sm:grid-cols-2">{plats.map((p) => <Field key={p} label={p === 'x' ? 'X (Twitter)' : p[0].toUpperCase() + p.slice(1)}><input className={inp} placeholder="https://…" value={links[p] || ''} onChange={(e) => setLinks({ ...links, [p]: e.target.value })} /></Field>)}</div></div>
      <div className={`${card} space-y-4`}><h2 className="text-lg font-bold">Legal pages</h2>{T('privacy', 'Privacy Policy', 5, 'Leave empty to use the default text')}{T('terms', 'Terms & Conditions', 5, 'Leave empty to use the default text')}</div>
      <div className="sticky bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-10 flex items-center gap-4 rounded-2xl border border-black/10 bg-white/95 p-3 shadow-lg backdrop-blur md:bottom-4"><button className={solid}><CheckCircle2 size={16} /> Save settings</button><span className="text-sm">{msg}</span></div>
    </form>
  )
}
function RowEditor({ r, fields, onSave, onDelete }) {
  const [v, setV] = useState(r)
  return (
    <div className="space-y-3 p-4">
      {fields.map(([k, label, long]) => <Field key={k} label={label}>{long ? <textarea className={inp} rows={3} value={v[k] || ''} onChange={(e) => setV({ ...v, [k]: e.target.value })} /> : <input className={inp} value={v[k] || ''} onChange={(e) => setV({ ...v, [k]: e.target.value })} />}</Field>)}
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-2">Order <input type="number" className="w-20 rounded-lg border border-black/20 px-2 py-1.5" value={v.sort_order ?? 0} onChange={(e) => setV({ ...v, sort_order: Number(e.target.value) })} /></label>
        <label className="flex items-center gap-2"><input type="checkbox" className="h-5 w-5" checked={v.is_published !== false} onChange={(e) => setV({ ...v, is_published: e.target.checked })} /> Show on site</label>
        <button type="button" className={solid} onClick={() => onSave(v)}>{r.id ? 'Save' : <><Plus size={16} /> Add</>}</button>{r.id && <button type="button" className={danger} onClick={() => onDelete(r.id)} aria-label="Delete"><Trash2 size={16} /></button>}
      </div>
    </div>
  )
}
function Rows({ table, title, fields }) {
  const [rows, setRows] = useState([]), [n, setN] = useState(0)
  const load = () => supabase.from(table).select('*').order('sort_order').then(({ data }) => setRows(data || []))
  useEffect(() => { load() }, [])
  const save = async (r) => { const { id, ...rest } = r; const { error } = id ? await supabase.from(table).update(rest).eq('id', id) : await supabase.from(table).insert(rest); if (error) alert(error.message); setN(n + 1); load() }
  const del = async (id) => { if (confirm('Delete this?')) { await supabase.from(table).delete().eq('id', id); load() } }
  return (
    <div><h2 className="mb-3 text-xl font-bold">{title}</h2>
      <div className="divide-y divide-black/10 rounded-2xl border border-black/10 bg-white">{rows.map((r) => <RowEditor key={r.id} r={r} fields={fields} onSave={save} onDelete={del} />)}
        <div className="bg-green-50/60"><p className="px-4 pt-4 text-sm font-semibold text-brand">Add new</p><RowEditor key={'new' + n} r={{ sort_order: rows.length }} fields={fields} onSave={save} onDelete={del} /></div></div>
    </div>
  )
}
const Content = () => <div><Head title="Content" sub="Edit what visitors read on your site" /><div className="space-y-10"><Settings /><Rows table="faqs" title="FAQs" fields={[['question', 'Question'], ['answer', 'Answer', true]]} /><Rows table="testimonials" title="Testimonials" fields={[['author_name', 'Name'], ['quote', 'Quote', true]]} /></div></div>
function Messages() {
  const [m, setM] = useState(null)
  useEffect(() => { supabase.from('contact_messages').select('*').order('created_at', { ascending: false }).limit(100).then(({ data }) => setM(data || [])) }, [])
  return <div><Head title="Messages" sub="From the contact form" /><div className="divide-y divide-black/10 rounded-2xl border border-black/10 bg-white">{!m && <p className="p-6">Loading…</p>}{m?.length === 0 && <Empty icon={Mail} text="No messages yet." />}{m?.map((x) => <div key={x.id} className="p-4"><p className="font-semibold">{x.name} <span className="text-sm font-normal opacity-50">{new Date(x.created_at).toLocaleDateString()}</span></p><a className="text-sm text-brand underline" href={`mailto:${x.email}`}>{x.email}</a><p className="mt-2 whitespace-pre-line opacity-80">{x.message}</p></div>)}</div></div>
}

// ---------- System: health, problems and a log, in plain English (Simple) or full detail (Developer) ----------
const SYS_AREAS = { payment: 'Payments', email: 'Emails', signin: 'Sign-in', webhook: 'Flutterwave notices', checker: 'Payment checker', admin: 'Admin actions', site: 'Website' }
const when = (d) => new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
// Message for WhatsApp: what broke, when, and the technical detail the developer needs.
const report = (title, lines) => [`*EDS Shop: ${title}*`, `Site: ${location.host}`, `Time: ${new Date().toLocaleString()}`, '', ...lines, '', '(Sent from Admin › System)'].join('\n').slice(0, 3500)
const eventLines = (e) => [`Problem: ${e.message}`, `When: ${when(e.at)}`, `Area: ${SYS_AREAS[e.area] || e.area}`, e.order_number && `Order: ${e.order_number}`, e.detail && `Details: ${JSON.stringify(e.detail).slice(0, 900)}`].filter(Boolean)
function useDev() {
  const [dev, setDev] = useState({ name: 'DevLaunch', whatsapp: '' })
  useEffect(() => { supabase.from('ops_settings').select('key,value').then(({ data }) => { const m = Object.fromEntries((data || []).map((r) => [r.key, r.value])); setDev({ name: m.developer_name || 'DevLaunch', whatsapp: m.developer_whatsapp || '' }) }) }, [])
  const send = (title, lines) => { const url = `https://wa.me/${dev.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(report(title, lines))}`; window.open(url, '_blank', 'noopener') }
  return { dev, setDev, send }
}
const Dot = ({ ok }) => ok === true ? <CheckCircle2 size={20} className="shrink-0 text-brand" aria-label="Working" /> : ok === false ? <AlertTriangle size={20} className="shrink-0 text-accent" aria-label="Problem" /> : <MinusCircle size={20} className="shrink-0 opacity-40" aria-label="Optional" />

function System() {
  const [mode, setModeS] = useState(() => { try { return localStorage.getItem('eds-sys-mode') || 'simple' } catch { return 'simple' } })
  const setMode = (m) => { setModeS(m); try { localStorage.setItem('eds-sys-mode', m) } catch {} }
  const [checks, setChecks] = useState(null), [events, setEvents] = useState(null), [msg, setMsg] = useState(null), [busy, setBusy] = useState('')
  const { dev, setDev, send } = useDev()
  const load = async () => {
    setChecks(null)
    const [h, ev] = await Promise.all([api('health'), supabase.from('ops_events').select('*').order('at', { ascending: false }).limit(300)])
    setChecks(h.checks || []); setEvents(ev.data || [])
    if (h.error) setMsg({ bad: true, t: h.error })
  }
  useEffect(() => { load() }, [])
  const tool = async (action, extra) => { setBusy(action); setMsg(null); const r = await api(action, null, extra); setMsg(r.error ? { bad: true, t: r.error } : { t: r.message }); setBusy(''); const ev = await supabase.from('ops_events').select('*').order('at', { ascending: false }).limit(300); setEvents(ev.data || []) }
  const resolve = async (e) => { await supabase.from('ops_events').update({ resolved: true }).eq('id', e.id); setEvents(events.map((x) => (x.id === e.id ? { ...x, resolved: true } : x))) }
  const week = Date.now() - 7 * 864e5
  const problems = (events || []).filter((e) => e.level !== 'info' && !e.resolved && new Date(e.at) > week)
  const broken = (checks || []).filter((c) => c.ok === false)
  const fullReport = () => send('System report', [...(checks || []).map((c) => `${c.ok === true ? 'OK' : c.ok === false ? 'PROBLEM' : '--'} ${c.label}: ${c.summary}`), '', `Open problems (7 days): ${problems.length}`, ...problems.slice(0, 8).map((e) => `- ${when(e.at)} ${e.message}${e.order_number ? ` (${e.order_number})` : ''}`)])
  return (
    <div className="space-y-4">
      <Head title="System" sub="Is everything working, and what to tell the developer" />
      <div className="flex items-center gap-2"><Chips value={mode} set={setMode} options={[['simple', 'Simple'], ['dev', 'Developer']]} /><span className="flex-1" /><button onClick={load} className="grid h-11 w-11 place-items-center rounded-full hover:bg-black/5" aria-label="Refresh"><RefreshCw size={18} /></button></div>
      {msg && <p className={`rounded-xl p-3 text-sm ${msg.bad ? 'bg-red-50 text-red-800' : 'bg-green-50'}`} role="status">{msg.t}</p>}
      {!checks ? <Skel /> : mode === 'simple' ? (
        <>
          <div className={`rounded-3xl p-5 ${broken.length || problems.some((p) => p.level === 'error') ? 'bg-red-50' : problems.length ? 'bg-amber-50' : 'bg-green-50'}`}>
            <p className="text-xl font-bold">{broken.length ? `${broken.length} thing${broken.length === 1 ? '' : 's'} not working` : problems.length ? `Working, with ${problems.length} thing${problems.length === 1 ? '' : 's'} to look at` : 'Everything is working'}</p>
            <p className="mt-1 text-sm opacity-75">{broken.length || problems.length ? 'Each item below says what happened and what to do. If you are not sure, send it to the developer.' : 'Payments, emails and the payment checker are all fine.'}</p>
            {(broken.length > 0 || problems.length > 0) && dev.whatsapp && <button onClick={fullReport} className={`${solid} mt-4 w-full !py-3 sm:w-auto`}><Send size={16} /> Send full report to {dev.name}</button>}
          </div>
          <div className={card}><p className="mb-2 font-semibold">Checks</p>
            <ul className="divide-y divide-black/5">{checks.map((c) => (
              <li key={c.key} className="flex gap-3 py-3"><Dot ok={c.ok} /><div className="min-w-0 flex-1"><p className="font-semibold leading-snug">{c.label}</p><p className="text-sm opacity-75">{c.summary}</p>
                {c.ok === false && <><p className="mt-1 text-sm"><b>What to do:</b> {c.fix}</p>{dev.whatsapp && <button onClick={() => send(c.label, [`Check failed: ${c.label}`, `What we see: ${c.summary}`, c.detail && `Details: ${JSON.stringify(c.detail)}`].filter(Boolean))} className="mt-2 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-brand"><Send size={14} /> Send to {dev.name}</button>}</>}
              </div></li>
            ))}</ul>
          </div>
          <div className={card}><p className="mb-1 font-semibold">Problems this week</p>
            {problems.length === 0 ? <p className="text-sm opacity-70">None. Nice.</p> : <ul className="divide-y divide-black/5">{problems.map((e) => (
              <li key={e.id} className="py-3"><p className="text-sm font-semibold leading-snug">{e.message}</p><p className="text-xs opacity-60">{when(e.at)} · {SYS_AREAS[e.area] || e.area}{e.order_number ? ` · ${e.order_number}` : ''}</p>
                <div className="mt-1 flex flex-wrap gap-x-4">{dev.whatsapp && <button onClick={() => send(e.message, eventLines(e))} className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-brand"><Send size={14} /> Send to {dev.name}</button>}<button onClick={() => resolve(e)} className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold"><CheckCircle2 size={14} /> Mark as fixed</button></div></li>
            ))}</ul>}
          </div>
          <EmailLog events={events} />
          <div className={`${card} grid gap-2 sm:grid-cols-2`}>
            <button disabled={!!busy} onClick={() => tool('test_email')} className={`${outline} !py-3`}>{busy === 'test_email' ? <Loader2 className="animate-spin" size={16} /> : <Mail size={16} />} Send me a test email</button>
            <button disabled={!!busy} onClick={() => tool('run_checker')} className={`${outline} !py-3`}>{busy === 'run_checker' ? <Loader2 className="animate-spin" size={16} /> : <RefreshCw size={16} />} Check unpaid orders now</button>
          </div>
        </>
      ) : <DevConsole checks={checks} events={events} setEvents={setEvents} tool={tool} busy={busy} dev={dev} setDev={setDev} send={send} resolve={resolve} />}
    </div>
  )
}
// Recent emails with a "did it arrive?" check (asks Resend for the delivery status).
function EmailLog({ events }) {
  const [st, setSt] = useState({})
  const mails = (events || []).filter((e) => e.area === 'email').slice(0, 8)
  const check = async (e) => { setSt((s) => ({ ...s, [e.id]: '…' })); const r = await api('email_status', null, { id: e.detail?.resend_id }); setSt((s) => ({ ...s, [e.id]: r.error || r.message })) }
  return (
    <div className={card}><p className="mb-1 font-semibold">Recent emails</p>
      {mails.length === 0 ? <p className="text-sm opacity-70">No emails logged yet.</p> : <ul className="divide-y divide-black/5">{mails.map((e) => (
        <li key={e.id} className="flex items-start gap-3 py-3"><Dot ok={e.level === 'info'} /><div className="min-w-0 flex-1"><p className="break-words text-sm leading-snug">{e.message}</p><p className="text-xs opacity-60">{when(e.at)}{e.order_number ? ` · ${e.order_number}` : ''}</p>
          {e.level !== 'info' && e.detail?.error && <p className="mt-1 break-words text-xs text-red-800">{e.detail.error}</p>}
          {e.detail?.resend_id && (st[e.id] ? <p className="mt-1 text-sm font-semibold">{st[e.id]}</p> : <button onClick={() => check(e)} className="mt-1 min-h-10 text-sm font-semibold text-brand">Did it arrive?</button>)}
        </div></li>
      ))}</ul>}
    </div>
  )
}
function DevConsole({ checks, events, setEvents, tool, busy, dev, setDev, send, resolve }) {
  const [lv, setLv] = useState('all'), [ar, setAr] = useState('all'), [q, setQ] = useState(''), [open, setOpen] = useState(null), [to, setTo] = useState(''), [saved, setSaved] = useState('')
  const needle = q.trim().toLowerCase()
  const shown = (events || []).filter((e) => (lv === 'all' || e.level === lv) && (ar === 'all' || e.area === ar) && (!needle || JSON.stringify(e).toLowerCase().includes(needle)))
  const tone2 = { error: 'bg-red-100 text-red-800', warn: 'bg-amber-100 text-amber-800', info: 'bg-black/5' }
  const saveDev = async () => { await supabase.from('ops_settings').upsert([{ key: 'developer_name', value: dev.name }, { key: 'developer_whatsapp', value: dev.whatsapp.replace(/\D/g, '') }]); setSaved('Saved.') }
  const clearOld = async () => { if (!confirm('Delete all info messages and fixed problems older than 7 days?')) return; await supabase.from('ops_events').delete().lt('at', new Date(Date.now() - 7 * 864e5).toISOString()).or('level.eq.info,resolved.eq.true'); const ev = await supabase.from('ops_events').select('*').order('at', { ascending: false }).limit(300); setEvents(ev.data || []) }
  return (
    <>
      <div className={card}><p className="mb-2 font-semibold">Health checks</p>
        <ul className="divide-y divide-black/5">{checks.map((c) => (
          <li key={c.key} className="py-3"><div className="flex gap-3"><Dot ok={c.ok} /><div className="min-w-0 flex-1"><p className="font-semibold">{c.label} <span className="font-mono text-xs opacity-50">{c.key}</span></p><p className="text-sm opacity-75">{c.summary}</p>{c.fix && <p className="text-sm opacity-75">Fix: {c.fix}</p>}
            {c.detail && <pre className="mt-1 overflow-x-auto rounded-lg bg-[#0d1a0d] p-2 text-xs text-green-200">{JSON.stringify(c.detail, null, 2)}</pre>}</div></div></li>
        ))}</ul>
      </div>
      <div className={`${card} space-y-3`}>
        <p className="font-semibold">Event log <span className="text-sm font-normal opacity-60">({shown.length} of {events?.length || 0}, newest first, kept 60 days)</span></p>
        <div className="relative"><Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 opacity-50" /><input className={`${inp} !pl-11`} type="search" placeholder="Search messages, emails, order numbers, details" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Chips value={lv} set={setLv} options={[['all', 'All'], ['error', 'Errors'], ['warn', 'Warnings'], ['info', 'Info']]} />
        <Chips value={ar} set={setAr} options={[['all', 'All areas'], ...Object.entries(SYS_AREAS)]} />
        <ul className="divide-y divide-black/5 font-mono text-[13px]">
          {shown.length === 0 && <li className="py-6 text-center font-sans text-sm opacity-60">Nothing matches.</li>}
          {shown.map((e) => (
            <li key={e.id}>
              <button onClick={() => setOpen(open === e.id ? null : e.id)} aria-expanded={open === e.id} className="flex w-full items-start gap-2 py-2.5 text-left">
                <span className={`mt-0.5 shrink-0 rounded px-1.5 text-[11px] font-bold uppercase ${tone2[e.level]}`}>{e.level}</span>
                <span className="min-w-0 flex-1"><span className={`block break-words font-sans text-sm ${e.resolved ? 'line-through opacity-50' : ''}`}>{e.message}</span><span className="block text-[11px] opacity-50">{new Date(e.at).toISOString().replace('T', ' ').slice(0, 19)}Z · {e.area}{e.order_number ? ` · ${e.order_number}` : ''}</span></span>
              </button>
              {open === e.id && <div className="pb-3">
                <pre className="max-h-72 overflow-auto rounded-lg bg-[#0d1a0d] p-3 text-xs text-green-200">{JSON.stringify(e, null, 2)}</pre>
                <div className="mt-2 flex flex-wrap gap-x-4 font-sans">
                  <button onClick={() => navigator.clipboard?.writeText(JSON.stringify(e, null, 2))} className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold"><Copy size={14} /> Copy</button>
                  {dev.whatsapp && <button onClick={() => send(e.message, eventLines(e))} className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-brand"><Send size={14} /> Send to {dev.name}</button>}
                  {!e.resolved && e.level !== 'info' && <button onClick={() => resolve(e)} className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold"><CheckCircle2 size={14} /> Mark as fixed</button>}
                </div>
              </div>}
            </li>
          ))}
        </ul>
      </div>
      <div className={`${card} space-y-3`}>
        <p className="font-semibold">Tools</p>
        <div className="flex gap-2"><input className={inp} type="email" placeholder="Send a test email to… (blank = you)" value={to} onChange={(e) => setTo(e.target.value)} /><button disabled={!!busy} onClick={() => tool('test_email', to ? { to } : undefined)} className={`${solid} shrink-0`}>{busy === 'test_email' ? <Loader2 className="animate-spin" size={16} /> : <Send size={16} />} Send</button></div>
        <div className="grid gap-2 sm:grid-cols-2">
          <button disabled={!!busy} onClick={() => tool('run_checker')} className={`${outline} !py-3`}>{busy === 'run_checker' ? <Loader2 className="animate-spin" size={16} /> : <RefreshCw size={16} />} Run payment checker now</button>
          <button onClick={clearOld} className={`${outline} !py-3`}><Trash2 size={16} /> Clear old info and fixed items</button>
        </div>
      </div>
      <div className={`${card} space-y-3`}>
        <p className="font-semibold">Developer contact</p>
        <p className="text-sm opacity-70">Used by every “Send to developer” button. Change it when a new developer takes over.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name"><input className={inp} value={dev.name} onChange={(e) => { setDev({ ...dev, name: e.target.value }); setSaved('') }} /></Field>
          <Field label="WhatsApp number" hint="With country code, e.g. 2348012345678"><input className={inp} inputMode="tel" value={dev.whatsapp} onChange={(e) => { setDev({ ...dev, whatsapp: e.target.value }); setSaved('') }} /></Field>
        </div>
        <div className="flex items-center gap-3"><button onClick={saveDev} className={solid}><CheckCircle2 size={16} /> Save</button>{saved && <span className="text-sm">{saved}</span>}</div>
      </div>
    </>
  )
}

const nav = [['overview', LayoutDashboard, 'Home'], ['products', Package, 'Products'], ['orders', Receipt, 'Orders'], ['customers', UserRound, 'Customers'], ['subscribers', Users, 'Newsletter'], ['content', SlidersHorizontal, 'Content'], ['messages', Mail, 'Messages'], ['system', Activity, 'System']]
const tabs = ['overview', 'products', 'orders', 'customers'] // on the phone's bottom bar; the rest live under "More"
const titles = Object.fromEntries(nav.map(([k, , l]) => [k, k === 'overview' ? 'Dashboard' : l]))
export default function Admin() {
  const [st, setSt] = useState('loading')
  const [sp, setSp] = useSearchParams()
  const tab = nav.some(([k]) => k === sp.get('t')) ? sp.get('t') : 'overview'
  const [orderFilter, setOrderFilter] = useState('all'), [order, setOrder] = useState(null), [more, setMore] = useState(false)
  const install = useAdminApp()
  const check = async () => {
    if (!supabase) return setSt('nosupa')
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return setSt('login')
    const { data } = await supabase.rpc('has_role', { r: 'admin' })
    setSt(data ? 'ok' : 'denied')
  }
  useEffect(() => { check() }, [])
  useEffect(() => { window.scrollTo(0, 0) }, [tab])
  const go = (k, filter) => { if (k === 'orders') setOrderFilter(filter || 'all'); setMore(false); setSp(k === 'overview' ? {} : { t: k }) }
  const out = async () => { await supabase.auth.signOut(); setSt('login') }
  if (st === 'loading') return <Center><Loader2 className="mx-auto animate-spin text-brand" /></Center>
  if (st === 'nosupa') return <Center>Connect Supabase first (see .env.example).</Center>
  if (st === 'login') return <Login done={check} />
  if (st === 'denied') return <Center><p>This account is not an admin.</p><button className={`${outline} mt-4`} onClick={out}>Sign out</button></Center>
  const views = { overview: <Overview go={go} openOrder={setOrder} />, products: <Products />, orders: <Orders key={orderFilter} filter={orderFilter} openOrder={setOrder} />, customers: <Customers />, subscribers: <Subscribers />, content: <Content />, messages: <Messages />, system: <System /> }
  const item = (on) => `flex min-h-11 items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${on ? 'bg-brand text-white' : 'hover:bg-black/5'}`
  const inMore = !tabs.includes(tab)
  return (
    <div className="min-h-dvh overflow-x-clip bg-cream md:grid md:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-1 overflow-y-auto border-r border-black/10 bg-white p-4 md:flex">
        <div className="mb-4 flex items-center gap-3 px-2"><img src="/brand/admin-icon-192.png" alt="" className="h-10 w-10 rounded-xl" /><p className="font-serif text-base font-semibold leading-tight">Eminent Digital Shop<span className="block font-sans text-xs font-normal opacity-60">Admin</span></p></div>
        {nav.map(([k, I, l]) => <button key={k} onClick={() => go(k)} className={item(tab === k)} aria-current={tab === k ? 'page' : undefined}><I size={18} /> {l}</button>)}
        <div className="mt-auto space-y-1 pt-4">
          {install && <button onClick={install} className={item(false)}><Smartphone size={18} /> Install admin app</button>}
          <a href="/" target="_blank" rel="noreferrer" className={item(false)}><ExternalLink size={18} /> View shop</a>
          <button onClick={out} className={item(false)}><LogOut size={18} /> Sign out</button>
          <p className="px-4 pt-3 text-xs opacity-50">Powered by DevLaunch</p>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-[calc(3.5rem+env(safe-area-inset-top))] items-center gap-3 border-b border-black/10 bg-white/95 px-4 pt-[env(safe-area-inset-top)] backdrop-blur md:hidden">
          <img src="/brand/admin-icon-192.png" alt="" className="h-8 w-8 shrink-0 rounded-lg" />
          <h1 className="min-w-0 flex-1 truncate text-lg font-bold">{titles[tab]}</h1>
          <a href="/" className="grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-black/5" aria-label="View shop"><ExternalLink size={20} /></a>
        </header>
        <main className="mx-auto w-full max-w-5xl px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-4 sm:px-6 md:pb-10 md:pt-8">{views[tab]}</main>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-black/10 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden" aria-label="Admin sections">
        {tabs.map((k) => { const [, I, l] = nav.find((n) => n[0] === k); return <button key={k} onClick={() => go(k)} aria-current={tab === k ? 'page' : undefined} className={`flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold ${tab === k ? 'text-brand' : 'text-ink/60'}`}><span className={`grid h-8 w-14 place-items-center rounded-full transition ${tab === k ? 'bg-green-100' : ''}`}><I size={20} /></span>{l}</button> })}
        <button onClick={() => setMore(true)} className={`flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold ${inMore ? 'text-brand' : 'text-ink/60'}`}><span className={`grid h-8 w-14 place-items-center rounded-full ${inMore ? 'bg-green-100' : ''}`}><Ellipsis size={20} /></span>More</button>
      </nav>
      {more && (
        <Sheet title="More" onClose={() => setMore(false)}>
          <div className="grid gap-1">
            {nav.filter(([k]) => !tabs.includes(k)).map(([k, I, l]) => <button key={k} onClick={() => go(k)} className={item(tab === k)}><I size={18} /> {l}</button>)}
            <hr className="my-2 border-black/10" />
            {install && <button onClick={install} className={item(false)}><Smartphone size={18} /> Install admin app</button>}
            <a href="/" className={item(false)}><ExternalLink size={18} /> View shop</a>
            <button onClick={out} className={item(false)}><LogOut size={18} /> Sign out</button>
            <p className="px-4 pt-3 text-xs opacity-50">Powered by DevLaunch</p>
          </div>
        </Sheet>
      )}
      {order && <OrderSheet id={order} onClose={() => setOrder(null)} changed={() => window.dispatchEvent(new Event('eds-orders-changed'))} />}
    </div>
  )
}
