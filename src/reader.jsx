import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, List, X, Loader2, FileText, AlignLeft, Library } from 'lucide-react'
import * as pdfjs from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { supabase } from './lib/supabase'
import { useSession } from './lib/auth'
import { primary } from './ui'

if (!Promise.withResolvers) Promise.withResolvers = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b }); return { promise, resolve, reject } }
pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
const ZOOMS = [1, 1.25, 1.5, 2]
const SIZES = [16, 18, 20, 22, 24]
const iconBtn = 'grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-black/5 disabled:opacity-30'
const ls = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v) } catch { return d } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} } }

// ---------- Turning PDF text back into readable, reflowing paragraphs ----------
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 12 }
async function pageText(page) {
  const vp = page.getViewport({ scale: 1 })
  const tc = await page.getTextContent()
  const items = tc.items.filter((it) => it.str && it.str.trim()).map((it) => ({ s: it.str, x: it.transform[4], y: it.transform[5], size: Math.hypot(it.transform[2], it.transform[3]) || 12, w: it.width }))
  return { items, h: vp.height, w: vp.width }
}
function toBlocks({ items, h }, body, title) {
  if (!items.length) return []
  // group into lines (top to bottom)
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x)
  const lines = []
  for (const it of sorted) {
    const l = lines[lines.length - 1]
    if (l && Math.abs(l.y - it.y) < Math.max(2, it.size * 0.45)) l.items.push(it)
    else lines.push({ y: it.y, items: [it] })
  }
  for (const l of lines) {
    l.items.sort((a, b) => a.x - b.x)
    let t = '', end = null
    for (const it of l.items) { if (end != null && it.x - end > it.size * 0.15 && !t.endsWith(' ') && !it.s.startsWith(' ')) t += ' '; t += it.s; end = it.x + it.w }
    l.text = t.replace(/\s+/g, ' ').trim(); l.x = l.items[0].x; l.size = median(l.items.map((i) => i.size))
  }
  // drop running headers / footers ("Page 12", the book title at the top)
  const keep = lines.filter((l) => !((l.y > h * 0.92 || l.y < h * 0.08) && (/^page \d+$/i.test(l.text) || /^\d+$/.test(l.text) || (title && l.text.toLowerCase() === title.toLowerCase()) || l.size < body * 0.85)))
  const left = Math.min(...keep.map((l) => l.x))
  const blocks = []
  let cur = null, prev = null
  for (const l of keep) {
    const heading = l.size >= body * 1.18
    const gap = prev ? prev.y - l.y : 0
    const newPara = !cur || heading !== (cur.type === 'h') || (heading ? gap > l.size * 1.9 : (gap > prev.size * 1.75 || l.x > left + body * 1.2))
    if (newPara) { cur = { type: heading ? 'h' : 'p', size: l.size, text: l.text }; blocks.push(cur) }
    else cur.text = cur.text.endsWith('-') ? cur.text.slice(0, -1) + l.text : `${cur.text} ${l.text}`
    prev = l
  }
  return blocks
}

export default function Reader() {
  const { slug } = useParams()
  const session = useSession()
  const [meta, setMeta] = useState(null), [doc, setDoc] = useState(null), [err, setErr] = useState('')
  const [file, setFile] = useState(() => ls.get(`read:${slug}:file`, 0))
  const [mode, setMode] = useState(() => ls.get('read:mode', typeof window !== 'undefined' && window.innerWidth < 760 ? 'text' : 'page'))
  const [size, setSize] = useState(() => ls.get('read:size', 1))
  const [page, setPage] = useState(1), [zoom, setZoom] = useState(0), [toc, setToc] = useState(null), [panel, setPanel] = useState('')
  const pages = doc?.numPages || 0
  const key = `read:${slug}:${file}`

  // Load: ask the server for a short-lived link (signed-in buyers only), then open the PDF.
  useEffect(() => {
    if (!session) return
    let cancelled = false
    setDoc(null); setToc(null); setErr('')
    ;(async () => {
      try {
        const r = await fetch(`/api/reader?slug=${encodeURIComponent(slug)}&file=${file}`, { headers: { authorization: `Bearer ${session.access_token}` } })
        const j = await r.json().catch(() => ({}))
        if (!r.ok || !j.url) throw new Error(j.error || 'We could not open this book.')
        const d = await pdfjs.getDocument({ url: j.url, disableRange: true, disableStream: true }).promise
        if (cancelled) return
        let start = ls.get(`read:${slug}:${j.file}`, 1)
        if ((j.files?.length || 1) === 1) {
          const { data } = await supabase.from('reading_progress').select('page').eq('product_id', j.product_id).maybeSingle()
          if (data?.page) start = data.page
        }
        setMeta(j); setPage(Math.min(Math.max(1, start), d.numPages)); setDoc(d)
        d.getOutline().then(async (o) => {
          if (!o?.length) return
          const flat = []
          for (const it of o.slice(0, 80)) {
            try { const dest = typeof it.dest === 'string' ? await d.getDestination(it.dest) : it.dest; if (dest) flat.push({ title: it.title, page: (await d.getPageIndex(dest[0])) + 1 }) } catch {}
          }
          if (!cancelled) setToc(flat)
        }).catch(() => {})
      } catch (e) { if (!cancelled) setErr(e.message || 'We could not open this book.') }
    })()
    return () => { cancelled = true }
  }, [session?.access_token, slug, file])

  // Save progress: this device right away, the account shortly after (single books only).
  const first = useRef(true)
  useEffect(() => {
    if (!doc || !meta) return
    ls.set(key, page); ls.set(`read:${slug}:file`, file)
    if (first.current) { first.current = false; return }
    if ((meta.files?.length || 1) > 1) return
    const t = setTimeout(() => { supabase.from('reading_progress').upsert({ user_id: session.user.id, product_id: meta.product_id, page, pages, updated_at: new Date().toISOString() }).then(() => {}) }, 1000)
    return () => clearTimeout(t)
  }, [page, doc, meta])

  const setM = (m) => { setMode(m); ls.set('read:mode', m) }
  const setS = (s) => { setSize(s); ls.set('read:size', s) }

  if (session === null) return <Gate title="Sign in to read" text="Your books are in your library. Sign in with the email you used to buy." />
  if (err) return <Gate title="We couldn't open this book" text={err} />
  const multi = (meta?.files?.length || 0) > 1
  const pct = pages ? Math.round((page / pages) * 100) : 0
  return (
    <div className="fixed inset-0 flex flex-col bg-[#f6f3ec] text-ink">
      <header className="flex items-center gap-1 border-b border-black/10 bg-white/95 px-2 pb-1 pt-[calc(0.25rem+env(safe-area-inset-top))] backdrop-blur">
        <Link to="/library" className={iconBtn} aria-label="Back to my library"><ArrowLeft size={20} /></Link>
        <div className="min-w-0 flex-1"><p className="truncate font-serif text-base font-semibold leading-tight sm:text-lg">{meta?.title || 'Opening…'}</p>{multi && <p className="truncate text-xs opacity-75">{meta.files[file]}</p>}</div>
        {multi && <button className={iconBtn} onClick={() => setPanel('books')} aria-label="Books in this bundle"><Library size={20} /></button>}
        {toc?.length > 0 && <button className={iconBtn} onClick={() => setPanel('toc')} aria-label="Contents"><List size={20} /></button>}
        <button className="flex h-11 shrink-0 items-center gap-1 rounded-full px-2.5 text-sm font-semibold hover:bg-black/5 sm:px-3" onClick={() => setM(mode === 'text' ? 'page' : 'text')} aria-label={mode === 'text' ? 'Switch to page view' : 'Switch to text view'}>{mode === 'text' ? <><FileText size={18} aria-hidden="true" /><span className="hidden sm:inline">Page</span></> : <><AlignLeft size={18} aria-hidden="true" /><span className="hidden sm:inline">Text</span></>}</button>
        {mode === 'text'
          ? <><button className={`${iconBtn} text-sm font-bold`} onClick={() => setS(Math.max(0, size - 1))} disabled={size === 0} aria-label="Smaller text">A−</button><button className={`${iconBtn} text-lg font-bold`} onClick={() => setS(Math.min(SIZES.length - 1, size + 1))} disabled={size === SIZES.length - 1} aria-label="Bigger text">A+</button></>
          : <><button className={iconBtn} onClick={() => setZoom((z) => Math.max(0, z - 1))} disabled={zoom === 0} aria-label="Zoom out"><ZoomOut size={20} /></button><button className={iconBtn} onClick={() => setZoom((z) => Math.min(ZOOMS.length - 1, z + 1))} disabled={zoom === ZOOMS.length - 1} aria-label="Zoom in"><ZoomIn size={20} /></button></>}
      </header>

      {!doc ? <div className="grid flex-1 place-items-center" role="status"><div className="text-center"><Loader2 className="mx-auto animate-spin text-brand" size={36} aria-hidden="true" /><p className="mt-3">Opening your book…</p></div></div>
        : mode === 'text' ? <TextView doc={doc} page={page} setPage={setPage} fontPx={SIZES[size]} title={meta?.title} />
          : <PageView doc={doc} page={page} setPage={setPage} zoom={zoom} />}

      {mode === 'page' && doc && (
        <footer className="border-t border-black/10 bg-white/95 px-3 pb-[max(.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur">
          <div className="mx-auto flex max-w-2xl items-center gap-2">
            <button className={iconBtn} onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} aria-label="Previous page"><ChevronLeft /></button>
            <label className="flex-1"><span className="sr-only">Go to page</span><input type="range" min={1} max={pages || 1} value={page} onChange={(e) => setPage(Number(e.target.value))} className="w-full accent-[#0b4d0b]" /></label>
            <button className={iconBtn} onClick={() => setPage((p) => Math.min(pages, p + 1))} disabled={page >= pages} aria-label="Next page"><ChevronRight /></button>
          </div>
          <p className="text-center text-sm opacity-75" aria-live="polite">Page {page} of {pages} · {pct}%</p>
        </footer>
      )}
      {mode === 'text' && doc && <div className="border-t border-black/10 bg-white/95 px-4 py-2 text-center text-sm opacity-80 pb-[max(.5rem,env(safe-area-inset-bottom))]" aria-live="polite"><div className="mx-auto mb-1 h-1.5 max-w-md overflow-hidden rounded-full bg-black/10"><div className="h-full bg-brand" style={{ width: `${pct}%` }} /></div>{pct}% · page {page} of {pages}</div>}

      {panel && (
        <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label={panel === 'toc' ? 'Contents' : 'Books in this bundle'}>
          <button className="flex-1 bg-black/40" onClick={() => setPanel('')} aria-label="Close" />
          <div className="flex w-full max-w-sm flex-col bg-white">
            <div className="flex items-center justify-between border-b border-black/10 p-3"><p className="font-serif text-xl font-semibold">{panel === 'toc' ? 'Contents' : 'Books in this bundle'}</p><button className={iconBtn} onClick={() => setPanel('')} aria-label="Close"><X /></button></div>
            <ol className="flex-1 overflow-y-auto p-2">
              {panel === 'toc' && toc.map((t, i) => <li key={i}><button onClick={() => { setPage(t.page); setPanel('') }} className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-lg px-3 text-left hover:bg-black/5 ${t.page <= page && (toc[i + 1]?.page || 1e9) > page ? 'bg-green-50 font-semibold text-brand' : ''}`}><span>{t.title}</span><span className="text-sm opacity-70">{t.page}</span></button></li>)}
              {panel === 'books' && meta.files.map((n, i) => <li key={i}><button onClick={() => { first.current = true; setFile(i); setPanel('') }} className={`flex min-h-12 w-full items-center gap-3 rounded-lg px-3 text-left hover:bg-black/5 ${i === file ? 'bg-green-50 font-semibold text-brand' : ''}`}><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-black/5 text-sm">{i + 1}</span>{n}</button></li>)}
            </ol>
          </div>
        </div>
      )}
    </div>
  )
}

// ---------- Page view: the real page, margins trimmed so the text is as big as possible ----------
function PageView({ doc, page, setPage, zoom }) {
  const canvas = useRef(null), box = useRef(null), task = useRef(null), touch = useRef(null)
  const [busy, setBusy] = useState(true)
  const pages = doc.numPages
  const draw = useCallback(async () => {
    if (!canvas.current || !box.current) return
    setBusy(true)
    const pg = await doc.getPage(page)
    const base = pg.getViewport({ scale: 1 })
    // find where the text actually is, and crop the empty margins
    let crop = { x0: 0, y0: 0, x1: base.width, y1: base.height }
    try {
      const { items } = await pageText(pg)
      if (items.length > 8) {
        const pad = 14
        const xs = items.flatMap((i) => [i.x, i.x + i.w]), ys = items.flatMap((i) => [i.y, i.y + i.size])
        crop = { x0: Math.max(0, Math.min(...xs) - pad), x1: Math.min(base.width, Math.max(...xs) + pad), y0: Math.max(0, base.height - Math.max(...ys) - pad), y1: Math.min(base.height, base.height - Math.min(...ys) + pad) }
      }
    } catch {}
    const cw = crop.x1 - crop.x0, ch = crop.y1 - crop.y0
    const width = Math.min(box.current.clientWidth - 12, 900) * ZOOMS[zoom]
    const scale = width / cw
    const vp = pg.getViewport({ scale })
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const c = canvas.current
    c.width = Math.floor(cw * scale * dpr); c.height = Math.floor(ch * scale * dpr)
    c.style.width = `${Math.floor(cw * scale)}px`; c.style.height = `${Math.floor(ch * scale)}px`
    task.current?.cancel?.()
    task.current = pg.render({ canvasContext: c.getContext('2d'), viewport: vp, transform: [dpr, 0, 0, dpr, -crop.x0 * scale * dpr, -crop.y0 * scale * dpr] })
    try { await task.current.promise } catch {}
    setBusy(false)
    box.current.scrollTo?.({ top: 0 })
  }, [doc, page, zoom])
  useEffect(() => { draw() }, [draw])
  useEffect(() => { const r = () => draw(); window.addEventListener('resize', r); return () => window.removeEventListener('resize', r) }, [draw])
  useEffect(() => {
    const k = (e) => { if (e.key === 'ArrowRight' || e.key === 'PageDown') setPage((p) => Math.min(pages, p + 1)); if (e.key === 'ArrowLeft' || e.key === 'PageUp') setPage((p) => Math.max(1, p - 1)) }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [pages])
  const go = (n) => setPage((p) => Math.min(Math.max(1, p + n), pages))
  return (
    <main ref={box} className="relative flex-1 overflow-auto" aria-label={`Page ${page} of ${pages}`}
      onTouchStart={(e) => { touch.current = [e.touches[0].clientX, e.touches[0].clientY] }}
      onTouchEnd={(e) => { if (!touch.current || zoom > 0) return; const dx = e.changedTouches[0].clientX - touch.current[0], dy = e.changedTouches[0].clientY - touch.current[1]; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1); touch.current = null }}>
      <div className={`mx-auto w-fit py-2 transition-opacity ${busy ? 'opacity-60' : ''}`}><canvas ref={canvas} className="block rounded-sm bg-white shadow-md" onContextMenu={(e) => e.preventDefault()} aria-hidden="true" /></div>
      {zoom === 0 && <><button className="absolute inset-y-0 left-0 w-1/5" onClick={() => go(-1)} aria-label="Previous page" tabIndex={-1} /><button className="absolute inset-y-0 right-0 w-1/5" onClick={() => go(1)} aria-label="Next page" tabIndex={-1} /></>}
    </main>
  )
}

// ---------- Text view: the words flow to fit the phone, at a comfortable size ----------
function TextView({ doc, page, setPage, fontPx, title }) {
  const pages = doc.numPages
  const [data, setData] = useState({}) // page -> blocks (or 'image')
  const [body, setBody] = useState(null)
  const box = useRef(null), jumped = useRef(false), target = useRef(page)
  // extract text page by page in the background, starting near where the reader is
  useEffect(() => {
    let stop = false
    ;(async () => {
      const raw = {}
      const sample = []
      for (let i = 1; i <= Math.min(pages, 12); i++) { raw[i] = await pageText(await doc.getPage(i)); sample.push(...raw[i].items.map((x) => x.size)) }
      const b = median(sample); if (stop) return; setBody(b)
      const order = [...Array(pages)].map((_, i) => i + 1).sort((a, c) => Math.abs(a - target.current) - Math.abs(c - target.current))
      const out = {}
      let n = 0
      for (const p of order) {
        if (stop) return
        const r = raw[p] || await pageText(await doc.getPage(p))
        const blocks = toBlocks(r, b, title)
        out[p] = blocks.reduce((s, x) => s + x.text.length, 0) < 40 ? 'image' : blocks
        if (++n % 8 === 0 || p === target.current) setData({ ...out })
      }
      if (!stop) setData({ ...out })
    })()
    return () => { stop = true }
  }, [doc])
  // jump to the saved page once it's ready, and when the contents list is used
  useEffect(() => {
    const el = box.current?.querySelector(`[data-page="${page}"]`)
    if (!jumped.current && data[page] && el) { el.scrollIntoView({ block: 'start' }); jumped.current = true }
  }, [data, page])
  useEffect(() => {
    if (target.current !== page && Math.abs(target.current - page) > 1) { box.current?.querySelector(`[data-page="${page}"]`)?.scrollIntoView({ block: 'start' }) }
    target.current = page
  }, [page])
  // which page is on screen now?
  useEffect(() => {
    if (!box.current) return
    const io = new IntersectionObserver((es) => { const v = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]; if (v && jumped.current) { const p = Number(v.target.dataset.page); target.current = p; setPage(p) } }, { root: box.current, rootMargin: '0px 0px -70% 0px' })
    box.current.querySelectorAll('[data-page]').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [data])
  return (
    <main ref={box} className="flex-1 overflow-y-auto" onContextMenu={(e) => e.preventDefault()}>
      <article className="mx-auto max-w-[38em] select-none px-5 py-8 font-serif" style={{ fontSize: fontPx, lineHeight: 1.7 }}>
        {[...Array(pages)].map((_, i) => {
          const p = i + 1, d = data[p]
          return (
            <section key={p} data-page={p} aria-label={`Page ${p}`} className={d ? "" : "min-h-[40vh]"}>
              {!d && <div className="my-6 space-y-3" aria-hidden="true">{[1, 2, 3, 4].map((k) => <div key={k} className="h-3 animate-pulse rounded bg-black/10" />)}</div>}
              {d === 'image' && <PageImage doc={doc} page={p} />}
              {Array.isArray(d) && d.map((b, k) => b.type === 'h'
                ? <h2 key={k} className="mb-3 mt-8 font-bold leading-tight text-brand" style={{ fontSize: Math.min(1.6, Math.max(1.15, b.size / (body || 12) * 0.9)) + 'em' }}>{b.text}</h2>
                : <p key={k} className={k === 0 && /^[a-z,;)]/.test(b.text) ? '-mt-4 mb-4' : 'mb-4'}>{b.text}</p>)}
            </section>
          )
        })}
      </article>
    </main>
  )
}
function PageImage({ doc, page }) {
  const c = useRef(null)
  useEffect(() => {
    let stop = false
    ;(async () => { const pg = await doc.getPage(page); if (stop || !c.current) return; const w = Math.min(c.current.parentElement.clientWidth, 560); const vp = pg.getViewport({ scale: w / pg.getViewport({ scale: 1 }).width }); const dpr = Math.min(window.devicePixelRatio || 1, 2); c.current.width = vp.width * dpr; c.current.height = vp.height * dpr; c.current.style.width = `${vp.width}px`; pg.render({ canvasContext: c.current.getContext('2d'), viewport: vp, transform: [dpr, 0, 0, dpr, 0, 0] }) })()
    return () => { stop = true }
  }, [doc, page])
  return <div className="my-6 flex justify-center"><canvas ref={c} className="rounded shadow" aria-hidden="true" /></div>
}

function Gate({ title, text }) {
  return (
    <div className="grid min-h-screen place-items-center bg-cream px-5 text-center">
      <div className="max-w-md"><h1 className="text-3xl font-bold">{title}</h1><p className="mt-3 opacity-80">{text}</p><Link to="/library" className={`${primary} mt-6`}>Go to my library</Link></div>
    </div>
  )
}
