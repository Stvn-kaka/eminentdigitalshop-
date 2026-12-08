import { useEffect, useState } from 'react'
import { LayoutDashboard, Package, Receipt, SlidersHorizontal, Mail, LogOut, Users, Smartphone, Plus, Pencil, Trash2, ExternalLink, Upload, FileText, Image as ImageIcon, ArrowLeft, Loader2, Lock, CheckCircle2 } from 'lucide-react'
import { supabase } from './lib/supabase'
import { naira } from './lib/data'
import { refreshSite } from './lib/site'
import { Cover } from './ui'

const inp = 'w-full rounded-xl border border-black/20 bg-white px-4 py-3 text-base focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25'
const btn = 'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition active:scale-95 disabled:opacity-50'
const solid = `${btn} bg-brand text-white hover:bg-brand-dark`
const outline = `${btn} border border-black/20 bg-white hover:bg-black/5`
const danger = `${btn} border border-red-200 text-accent hover:bg-red-50`
const card = 'rounded-2xl border border-black/10 bg-white p-4 sm:p-6'
const tone = { published: 'bg-green-100 text-green-800', paid: 'bg-green-100 text-green-800', draft: 'bg-amber-100 text-amber-800', pending: 'bg-amber-100 text-amber-800', archived: 'bg-gray-200 text-gray-700', failed: 'bg-red-100 text-red-700', abandoned: 'bg-gray-200 text-gray-700', refunded: 'bg-blue-100 text-blue-800' }
const Badge = ({ s }) => <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${tone[s] || tone.draft}`}>{s}</span>
const Field = ({ label, hint, children }) => <label className="block"><span className="mb-1.5 block text-sm font-semibold">{label}</span>{children}{hint && <span className="mt-1 block text-xs opacity-60">{hint}</span>}</label>
const Head = ({ title, sub, children }) => <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>{sub && <p className="text-sm opacity-60">{sub}</p>}</div>{children}</div>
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
function Overview({ go }) {
  const [d, setD] = useState(null)
  useEffect(() => {
    const c = (q) => q.select('*', { count: 'exact', head: true })
    const since = new Date(Date.now() - 30 * 864e5).toISOString()
    Promise.all([
      c(supabase.from('products')).eq('status', 'published'), c(supabase.from('products')).eq('status', 'draft'),
      supabase.from('orders').select('order_number,email,total_kobo,currency,status,created_at,paid_at').order('created_at', { ascending: false }).limit(1000),
      supabase.from('order_items').select('title_snapshot,orders!inner(status)').eq('orders.status', 'paid').limit(2000),
      c(supabase.from('newsletter_subscribers')), c(supabase.from('contact_messages')).gte('created_at', since),
    ]).then(([a, b, o, it, sub, msg]) => {
      const all = o.data || [], paid = all.filter((x) => x.status === 'paid'), ngn = paid.filter((x) => x.currency !== 'USD')
      const sum = (l) => l.reduce((s, x) => s + x.total_kobo, 0)
      const inDays = (n) => ngn.filter((x) => Date.now() - new Date(x.paid_at || x.created_at) < n * 864e5)
      const days = [...Array(14)].map((_, i) => dayKey(Date.now() - (13 - i) * 864e5))
      const perDay = Object.fromEntries(days.map((k) => [k, 0])); for (const x of ngn) { const k = dayKey(x.paid_at || x.created_at); if (k in perDay) perDay[k] += x.total_kobo }
      const top = {}; for (const r of it.data || []) top[r.title_snapshot] = (top[r.title_snapshot] || 0) + 1
      setD({
        pub: a.count || 0, draft: b.count || 0, paid: paid.length, rev: sum(ngn), usd: sum(paid.filter((x) => x.currency === 'USD')),
        week: sum(inDays(7)), month: sum(inDays(30)), avg: ngn.length ? Math.round(sum(ngn) / ngn.length / 100) * 100 : 0,
        unfinished: all.filter((x) => x.status === 'pending' && Date.now() - new Date(x.created_at) < 30 * 864e5).length,
        subs: sub.count || 0, msgs: msg.count || 0, days, perDay,
        top: Object.entries(top).sort((x, y) => y[1] - x[1]).slice(0, 5), recent: paid.slice(0, 5),
      })
    })
  }, [])
  if (!d) return <p>Loading…</p>
  const max = Math.max(1, ...Object.values(d.perDay))
  const stats = [['Total revenue', naira(d.rev) + (d.usd ? ` + $${(d.usd / 100).toFixed(2)}` : '')], ['Last 7 days', naira(d.week)], ['Last 30 days', naira(d.month)], ['Paid orders', d.paid], ['Average order', naira(d.avg)], ['Unfinished checkouts (30 days)', d.unfinished], ['Newsletter subscribers', d.subs], ['Live products', `${d.pub}${d.draft ? ` (+${d.draft} drafts)` : ''}`]]
  return (
    <div><Head title="Overview" sub="How your shop is doing" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{stats.map(([l, v]) => <div key={l} className={card}><p className="text-sm opacity-70">{l}</p><p className="mt-1 text-xl font-bold sm:text-2xl">{v}</p></div>)}</div>
      <div className={`${card} mt-5`}>
        <p className="mb-3 font-semibold">Sales in the last 14 days (₦)</p>
        <div className="flex h-40 items-end gap-1" role="img" aria-label={`Sales over the last 14 days. Total ${naira(d.days.reduce((s, k) => s + d.perDay[k], 0))}.`}>
          {d.days.map((k) => <div key={k} className="flex h-full flex-1 flex-col justify-end" title={`${k}: ${naira(d.perDay[k])}`}><div className="rounded-t bg-brand" style={{ height: `${(d.perDay[k] / max) * 100}%`, minHeight: d.perDay[k] ? 4 : 1, opacity: d.perDay[k] ? 1 : 0.15 }} /></div>)}
        </div>
        <div className="mt-1 flex justify-between text-xs opacity-70"><span>{new Date(d.days[0]).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span><span>Today</span></div>
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div className={card}><p className="mb-3 font-semibold">Best sellers</p>{d.top.length ? <ol className="space-y-2">{d.top.map(([t, n], i) => <li key={t} className="flex justify-between gap-3"><span className="min-w-0 truncate">{i + 1}. {t}</span><b className="shrink-0">{n} sold</b></li>)}</ol> : <p className="opacity-70">No sales yet. They will show here.</p>}</div>
        <div className={card}><div className="mb-3 flex items-center justify-between"><p className="font-semibold">Latest sales</p><button className="text-sm font-semibold text-brand" onClick={() => go('orders')}>All orders</button></div>{d.recent.length ? <ul className="space-y-2">{d.recent.map((o) => <li key={o.order_number} className="flex justify-between gap-3"><span className="min-w-0 truncate text-sm">{o.email}<span className="block opacity-60">{new Date(o.paid_at || o.created_at).toLocaleString()}</span></span><b className="shrink-0">{money(o.total_kobo, o.currency)}</b></li>)}</ul> : <p className="opacity-70">No sales yet.</p>}</div>
      </div>
      {d.msgs > 0 && <div className={`${card} mt-5 flex flex-wrap items-center justify-between gap-3`}><p><b>{d.msgs} message{d.msgs === 1 ? '' : 's'}</b> from customers in the last 30 days.</p><button className={outline} onClick={() => go('messages')}><Mail size={16} /> Read messages</button></div>}
      {d.draft > 0 && <div className={`${card} mt-5 flex flex-wrap items-center justify-between gap-3 border-amber-300 bg-amber-50`}><p><b>{d.draft} {d.draft === 1 ? 'product is' : 'products are'} still a draft</b> and hidden from the shop. Add the price, cover and PDF, then publish.</p><button className={solid} onClick={() => go('products')}><Package size={16} /> Open products</button></div>}
    </div>
  )
}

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
    touch?.setAttribute('href', '/app-icon-180.png')
    const on = (e) => { e.preventDefault(); setEv(e) }
    window.addEventListener('beforeinstallprompt', on)
    return () => { window.removeEventListener('beforeinstallprompt', on); prev && link?.setAttribute('href', prev); prevT && title?.setAttribute('content', prevT); prevI && touch?.setAttribute('href', prevI) }
  }, [])
  return ev ? async () => { ev.prompt(); await ev.userChoice; setEv(null) } : null
}

const Pick = ({ icon: I, label, file, current, accept, onPick }) => (
  <label className="flex items-center gap-3 rounded-xl border-2 border-dashed border-black/25 bg-cream p-4 transition hover:border-brand hover:bg-green-50">
    <I className="shrink-0 text-brand" /><span className="min-w-0 flex-1 text-sm"><b className="block">{label}</b><span className="block truncate opacity-70">{file ? file.name : current || 'No file chosen yet'}</span></span>
    <span className={`${outline} pointer-events-none`}><Upload size={16} /> Choose</span><input type="file" accept={accept} className="sr-only" onChange={(e) => onPick(e.target.files[0])} />
  </label>
)

function ProductForm({ p, done }) {
  const [f, setF] = useState(p || { title: '', slug: '', subtitle: '', description: '', product_type: 'ebook', status: 'draft', is_featured: false, cover_image_url: '' })
  const [price, setPrice] = useState(p ? p.price_kobo / 100 : 0), [cmp, setCmp] = useState(p?.compare_at_price_kobo ? p.compare_at_price_kobo / 100 : '')
  const [usd, setUsd] = useState(p?.price_usd_cents != null ? p.price_usd_cents / 100 : ''), [cmpUsd, setCmpUsd] = useState(p?.compare_at_price_usd_cents != null ? p.compare_at_price_usd_cents / 100 : '')
  const [hasDelivery, setHasDelivery] = useState(p ? 'delivery' in p : false)
  useEffect(() => { if (!p) supabase.from('products').select('delivery').limit(1).then(({ error }) => setHasDelivery(!error)) }, [])
  const [cover, setCover] = useState(null), [pdf, setPdf] = useState(null), [curPdf, setCurPdf] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  useEffect(() => { p && supabase.from('product_files').select('file_name').eq('product_id', p.id).limit(1).then(({ data }) => setCurPdf(data?.[0]?.file_name || '')) }, [])
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const coverUrl = cover ? URL.createObjectURL(cover) : f.cover_image_url
  async function save(e) {
    e.preventDefault(); setBusy(true); setErr('')
    try {
      if (f.status === 'published' && !pdf && !curPdf) throw new Error('Upload the book file before publishing.')
      const row = { title: f.title, slug: f.slug || slugify(f.title), subtitle: f.subtitle || null, description: f.description || null, product_type: f.product_type, price_kobo: Math.round(Number(price) * 100), compare_at_price_kobo: cmp ? Math.round(Number(cmp) * 100) : null, price_usd_cents: usd === '' ? null : Math.round(Number(usd) * 100), compare_at_price_usd_cents: cmpUsd === '' ? null : Math.round(Number(cmpUsd) * 100), status: f.status, is_featured: f.is_featured, cover_image_url: f.cover_image_url || null, updated_at: new Date().toISOString(), ...(hasDelivery ? { delivery: f.delivery || 'download' } : {}) }
      if (cover) row.cover_image_url = supabase.storage.from('covers').getPublicUrl(await up('covers', await shrink(cover))).data.publicUrl
      const { data, error } = await (p ? supabase.from('products').update(row).eq('id', p.id) : supabase.from('products').insert(row)).select().single()
      if (error) throw error
      if (pdf) {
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
      <button type="button" onClick={() => done(true)} className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline"><ArrowLeft size={16} /> Back to products</button>
      <Head title={p ? 'Edit product' : 'Add product'} />
      <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
        <div className="space-y-5">
          <div className={`${card} space-y-4`}>
            <Field label="Title"><input className={inp} value={f.title} onChange={set('title')} required /></Field>
            <Field label="Subtitle" hint="Optional line under the title"><input className={inp} value={f.subtitle || ''} onChange={set('subtitle')} /></Field>
            <Field label="Description"><textarea className={inp} rows={6} value={f.description || ''} onChange={set('description')} /></Field>
          </div>
          <div className={`${card} space-y-4`}>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Type"><select className={inp} value={f.product_type} onChange={set('product_type')}>{['ebook', 'template', 'guide', 'course'].map((t) => <option key={t}>{t}</option>)}</select></Field>
              <Field label="Price (₦)" hint={`Customers see: ${naira(Math.round(Number(price) * 100))}`}><input className={inp} type="number" min="0" value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
              <Field label="Old price (₦)" hint="Optional, shown crossed out"><input className={inp} type="number" min="0" value={cmp} onChange={(e) => setCmp(e.target.value)} /></Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="text-sm opacity-70 sm:pt-7">Buyers outside Nigeria pay the USD price, shown in their own currency.</div>
              <Field label="Price (USD)" hint="Leave empty to charge everyone in ₦"><input className={inp} type="number" min="0" step="0.01" value={usd} onChange={(e) => setUsd(e.target.value)} /></Field>
              <Field label="Old price (USD)" hint="Optional, shown crossed out"><input className={inp} type="number" min="0" step="0.01" value={cmpUsd} onChange={(e) => setCmpUsd(e.target.value)} /></Field>
            </div>
            <Pick icon={ImageIcon} label="Cover image" accept="image/*" file={cover} current={f.cover_image_url && 'Current cover is set'} onPick={setCover} />
            <Pick icon={FileText} label="Book file (PDF or ZIP, what customers download)" accept="application/pdf,application/zip,.zip" file={pdf} current={curPdf} onPick={setPdf} />
          </div>
        </div>
        <aside className="space-y-5">
          <div className={card}><p className="mb-3 text-sm font-semibold">Shop preview</p>
            <div className="overflow-hidden rounded-xl border border-black/10"><div className="aspect-[4/3]"><Cover p={{ title: f.title || 'Your title', product_type: f.product_type, cover_image_url: coverUrl }} /></div><div className="p-3"><p className="font-serif leading-snug">{f.title || 'Your title'}</p><p className="mt-1 font-semibold">{naira(Math.round(Number(price) * 100))}</p></div></div></div>
          <div className={`${card} space-y-4`}>
            <Field label="Status" hint="Draft is hidden. Published is live in the shop."><select className={inp} value={f.status} onChange={set('status')}><option>draft</option><option>published</option><option>archived</option></select></Field>
            <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" className="h-5 w-5" checked={f.is_featured} onChange={set('is_featured')} /> Featured product</label>
            {hasDelivery && <Field label="How buyers get it" hint="Read online keeps the file private: buyers read it in their library."><select className={inp} value={f.delivery || 'download'} onChange={set('delivery')}><option value="download">Download only</option><option value="reader">Read online only</option><option value="both">Read online + download</option></select></Field>}
          </div>
        </aside>
      </div>
      <div className="sticky bottom-20 z-10 mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-black/10 bg-white/95 p-3 shadow-lg backdrop-blur md:bottom-4">
        <button disabled={busy} className={solid}>{busy ? <Loader2 className="animate-spin" size={16} /> : <CheckCircle2 size={16} />} {busy ? 'Saving…' : 'Save product'}</button>
        <button type="button" onClick={() => done(true)} className={outline}>Cancel</button>{err && <p className="text-sm text-accent" role="alert">{err}</p>}
      </div>
    </form>
  )
}

function Products() {
  const [list, setList] = useState(null), [edit, setEdit] = useState(null), [q, setQ] = useState('')
  const load = () => supabase.from('products').select('*').order('created_at', { ascending: false }).then(({ data }) => setList(data || []))
  useEffect(() => { load() }, [])
  async function del(p) {
    if (!confirm(`Delete "${p.title}"? This cannot be undone.`)) return
    const { error } = await supabase.from('products').delete().eq('id', p.id)
    if (error) { await supabase.from('products').update({ status: 'archived' }).eq('id', p.id); alert('This product has orders, so it was archived instead.') }
    load()
  }
  if (edit) return <ProductForm p={edit === 'new' ? null : edit} done={(cancel) => { setEdit(null); if (!cancel) load() }} />
  const shown = list?.filter((p) => p.title.toLowerCase().includes(q.toLowerCase()))
  return (
    <div><Head title="Products" sub={list ? `${list.length} total` : ''}><button className={solid} onClick={() => setEdit('new')}><Plus size={18} /> Add product</button></Head>
      <input className={`${inp} mb-4`} placeholder="Search products…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="divide-y divide-black/10 rounded-2xl border border-black/10 bg-white">
        {!list && <p className="p-6">Loading…</p>}{shown?.length === 0 && <Empty icon={Package} text="No products found." />}
        {shown?.map((p) => (
          <div key={p.id} className="flex flex-wrap items-center gap-3 p-3 sm:p-4">
            <div className="h-16 w-14 shrink-0 overflow-hidden rounded-lg"><Cover p={p} sizes="64px" /></div>
            <div className="min-w-0 flex-1 basis-40"><p className="font-semibold leading-snug">{p.title}</p><p className="text-sm opacity-60">{p.product_type} · {naira(p.price_kobo)}{p.price_usd_cents != null && ` · $${p.price_usd_cents / 100}`}</p></div>
            <Badge s={p.status} />
            <div className="flex gap-2">
              <button className={outline} onClick={() => setEdit(p)}><Pencil size={16} /> Edit</button>
              {p.status === 'published' && <a className={outline} href={`/shop/${p.slug}`} target="_blank" rel="noreferrer" aria-label="View in shop"><ExternalLink size={16} /></a>}
              <button className={danger} onClick={() => del(p)} aria-label={`Delete ${p.title}`}><Trash2 size={16} /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function Orders() {
  const [list, setList] = useState(null)
  useEffect(() => { supabase.from('orders').select('order_number,email,total_kobo,currency,status,created_at').order('created_at', { ascending: false }).limit(100).then(({ data }) => setList(data || [])) }, [])
  return (
    <div><Head title="Orders" sub="Latest 100" />
      <div className="divide-y divide-black/10 rounded-2xl border border-black/10 bg-white">
        {!list && <p className="p-6">Loading…</p>}{list?.length === 0 && <Empty icon={Receipt} text="No orders yet." />}
        {list?.map((o) => <div key={o.order_number} className="flex flex-wrap items-center justify-between gap-2 p-4"><div className="min-w-0"><p className="font-semibold">{o.order_number}</p><p className="truncate text-sm opacity-70">{o.email} · {new Date(o.created_at).toLocaleDateString()}</p></div><div className="flex items-center gap-3"><span className="font-semibold">{o.currency === 'USD' ? `$${(o.total_kobo / 100).toFixed(2)}` : naira(o.total_kobo)}</span><Badge s={o.status} /></div></div>)}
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
      <div className="sticky bottom-20 z-10 flex items-center gap-4 rounded-2xl border border-black/10 bg-white/95 p-3 shadow-lg backdrop-blur md:bottom-4"><button className={solid}><CheckCircle2 size={16} /> Save settings</button><span className="text-sm">{msg}</span></div>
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

const nav = [['overview', LayoutDashboard, 'Overview'], ['products', Package, 'Products'], ['orders', Receipt, 'Orders'], ['subscribers', Users, 'Newsletter'], ['content', SlidersHorizontal, 'Content'], ['messages', Mail, 'Messages']]
export default function Admin() {
  const [st, setSt] = useState('loading'), [tab, setTab] = useState('overview')
  const install = useAdminApp()
  const check = async () => {
    if (!supabase) return setSt('nosupa')
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return setSt('login')
    const { data } = await supabase.rpc('has_role', { r: 'admin' })
    setSt(data ? 'ok' : 'denied')
  }
  useEffect(() => { check() }, [])
  const out = async () => { await supabase.auth.signOut(); setSt('login') }
  if (st === 'loading') return <Center><Loader2 className="mx-auto animate-spin text-brand" /></Center>
  if (st === 'nosupa') return <Center>Connect Supabase first (see .env.example).</Center>
  if (st === 'login') return <Login done={check} />
  if (st === 'denied') return <Center><p>This account is not an admin.</p><button className={`${outline} mt-4`} onClick={out}>Sign out</button></Center>
  const views = { overview: <Overview go={setTab} />, products: <Products />, orders: <Orders />, subscribers: <Subscribers />, content: <Content />, messages: <Messages /> }
  const item = (on) => `flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition ${on ? 'bg-brand text-white' : 'hover:bg-black/5'}`
  return (
    <div className="min-h-screen md:grid md:grid-cols-[230px_1fr]">
      <aside className="hidden border-r border-black/10 bg-white p-4 md:flex md:flex-col md:gap-1">
        <p className="mb-4 px-2 font-serif text-lg font-semibold leading-tight">Eminent Digital Shop<span className="block font-sans text-xs font-normal opacity-60">Admin</span></p>
        {nav.map(([k, I, l]) => <button key={k} onClick={() => setTab(k)} className={item(tab === k)}><I size={18} /> {l}</button>)}
        {install && <button onClick={install} className={`${item(false)} mt-auto`}><Smartphone size={18} /> Install admin app</button>}
        <a href="/" target="_blank" rel="noreferrer" className={`${item(false)} ${install ? '' : 'mt-auto'}`}><ExternalLink size={18} /> View shop</a>
        <button onClick={out} className={item(false)}><LogOut size={18} /> Sign out</button>
      </aside>
      <div>
        <header className="flex items-center justify-between gap-2 border-b border-black/10 bg-white px-4 py-2 md:hidden"><span className="font-serif font-semibold">Admin</span><div className="flex items-center gap-1">{install && <button onClick={install} className="flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-brand"><Smartphone size={16} /> Install</button>}<a href="/" className="flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-semibold"><ExternalLink size={16} /> Shop</a><button onClick={out} className="flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-semibold"><LogOut size={16} /> Sign out</button></div></header>
        <main className="mx-auto max-w-4xl px-4 py-6 pb-28 sm:px-6 md:pb-10">{views[tab]}</main>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-6 border-t border-black/10 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        {nav.map(([k, I, l]) => <button key={k} onClick={() => setTab(k)} className={`flex min-h-14 flex-col items-center justify-center gap-1 text-[10px] font-semibold ${tab === k ? 'text-brand' : 'opacity-70'}`}><I size={20} />{l}</button>)}
      </nav>
    </div>
  )
}
