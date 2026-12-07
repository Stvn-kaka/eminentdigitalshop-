import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, List, X, Loader2 } from 'lucide-react'
import * as pdfjs from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { supabase } from './lib/supabase'
import { useSession } from './lib/auth'
import { primary } from './ui'

if (!Promise.withResolvers) Promise.withResolvers = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b }); return { promise, resolve, reject } }
pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
const ZOOMS = [1, 1.25, 1.5, 2]
const iconBtn = 'grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-black/5 disabled:opacity-30'

export default function Reader() {
  const { slug } = useParams()
  const session = useSession()
  const [doc, setDoc] = useState(null), [meta, setMeta] = useState(null), [err, setErr] = useState('')
  const [page, setPage] = useState(1), [zoom, setZoom] = useState(0), [toc, setToc] = useState(null), [showToc, setShowToc] = useState(false), [busy, setBusy] = useState(true)
  const canvas = useRef(null), box = useRef(null), task = useRef(null), touch = useRef(null), ready = useRef(false)
  const pages = doc?.numPages || 0
  const key = `read:${slug}`

  // 1) Ask the server for a short-lived link (only works for signed-in buyers), then open the PDF.
  useEffect(() => {
    if (!session) return
    let cancelled = false
    ;(async () => {
      try {
        const r = await fetch(`/api/reader?slug=${encodeURIComponent(slug)}`, { headers: { authorization: `Bearer ${session.access_token}` } })
        const j = await r.json().catch(() => ({}))
        if (!r.ok || !j.url) throw new Error(j.error || 'We could not open this book.')
        const d = await pdfjs.getDocument({ url: j.url, disableRange: true, disableStream: true }).promise
        if (cancelled) return
        // Where did they stop? Server copy first, this device as a fallback.
        let start = Number(localStorage.getItem(key)) || 1
        const { data } = await supabase.from('reading_progress').select('page').eq('product_id', j.product_id).maybeSingle()
        if (data?.page) start = data.page
        setMeta(j); setDoc(d); setPage(Math.min(Math.max(1, start), d.numPages))
        d.getOutline().then(async (o) => {
          if (!o?.length) return
          const flat = []
          for (const it of o.slice(0, 60)) {
            try { const dest = typeof it.dest === 'string' ? await d.getDestination(it.dest) : it.dest; if (dest) flat.push({ title: it.title, page: (await d.getPageIndex(dest[0])) + 1 }) } catch {}
          }
          if (!cancelled) setToc(flat)
        }).catch(() => {})
      } catch (e) { if (!cancelled) setErr(e.message || 'We could not open this book.') }
    })()
    return () => { cancelled = true }
  }, [session?.access_token, slug])

  // 2) Draw the current page sharply at the screen's width.
  const draw = useCallback(async () => {
    if (!doc || !canvas.current || !box.current) return
    setBusy(true)
    const pg = await doc.getPage(page)
    const base = pg.getViewport({ scale: 1 })
    const width = Math.min(box.current.clientWidth - 16, 900) * ZOOMS[zoom]
    const vp = pg.getViewport({ scale: width / base.width })
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const c = canvas.current
    c.width = Math.floor(vp.width * dpr); c.height = Math.floor(vp.height * dpr)
    c.style.width = `${Math.floor(vp.width)}px`; c.style.height = `${Math.floor(vp.height)}px`
    task.current?.cancel?.()
    task.current = pg.render({ canvasContext: c.getContext('2d'), viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null })
    try { await task.current.promise } catch {}
    setBusy(false)
    box.current.scrollTo?.({ top: 0 })
  }, [doc, page, zoom])
  useEffect(() => { draw() }, [draw])
  useEffect(() => { const r = () => draw(); window.addEventListener('resize', r); return () => window.removeEventListener('resize', r) }, [draw])

  // 3) Save progress (this device straight away, the account a moment later).
  useEffect(() => {
    if (!doc || !meta) return
    if (!ready.current) { ready.current = true; return }
    try { localStorage.setItem(key, String(page)) } catch {}
    const t = setTimeout(() => {
      supabase.from('reading_progress').upsert({ user_id: session.user.id, product_id: meta.product_id, page, pages, updated_at: new Date().toISOString() }).then(() => {})
    }, 800)
    return () => clearTimeout(t)
  }, [page, doc, meta])

  const go = (n) => setPage((p) => Math.min(Math.max(1, p + n), pages || 1))
  useEffect(() => {
    const k = (e) => { if (e.key === 'ArrowRight' || e.key === 'PageDown') go(1); if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(-1); if (e.key === 'Escape') setShowToc(false) }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [pages])
  const onTouchStart = (e) => { touch.current = [e.touches[0].clientX, e.touches[0].clientY] }
  const onTouchEnd = (e) => {
    if (!touch.current || zoom > 0) return
    const dx = e.changedTouches[0].clientX - touch.current[0], dy = e.changedTouches[0].clientY - touch.current[1]
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1)
    touch.current = null
  }

  if (session === null) return <Gate title="Sign in to read" text="Your books are in your library. Sign in with the email you used to buy." />
  if (err) return <Gate title="We couldn't open this book" text={err} />
  const pct = pages ? Math.round((page / pages) * 100) : 0
  return (
    <div className="fixed inset-0 flex flex-col bg-[#f4f1ea] text-ink">
      <header className="flex items-center gap-2 border-b border-black/10 bg-white/95 px-2 py-1 backdrop-blur">
        <Link to="/library" className={iconBtn} aria-label="Back to my library"><ArrowLeft size={20} /></Link>
        <p className="min-w-0 flex-1 truncate font-serif text-lg font-semibold">{meta?.title || 'Opening…'}</p>
        {toc?.length > 0 && <button className={iconBtn} onClick={() => setShowToc(true)} aria-label="Contents"><List size={20} /></button>}
        <button className={iconBtn} onClick={() => setZoom((z) => Math.max(0, z - 1))} disabled={zoom === 0} aria-label="Zoom out"><ZoomOut size={20} /></button>
        <button className={iconBtn} onClick={() => setZoom((z) => Math.min(ZOOMS.length - 1, z + 1))} disabled={zoom === ZOOMS.length - 1} aria-label="Zoom in"><ZoomIn size={20} /></button>
      </header>

      <main ref={box} className="relative flex-1 overflow-auto" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} aria-label={pages ? `Page ${page} of ${pages}` : 'Loading book'}>
        {!doc && <div className="grid h-full place-items-center" role="status"><div className="text-center"><Loader2 className="mx-auto animate-spin text-brand" size={36} aria-hidden="true" /><p className="mt-3">Opening your book…</p></div></div>}
        <div className={`mx-auto w-fit py-3 transition-opacity ${busy ? 'opacity-60' : ''}`}>
          <canvas ref={canvas} className="block rounded-sm bg-white shadow-lg" onContextMenu={(e) => e.preventDefault()} aria-hidden="true" />
        </div>
        {doc && zoom === 0 && <>
          <button className="absolute inset-y-0 left-0 w-1/5" onClick={() => go(-1)} aria-label="Previous page" tabIndex={-1} />
          <button className="absolute inset-y-0 right-0 w-1/5" onClick={() => go(1)} aria-label="Next page" tabIndex={-1} />
        </>}
      </main>

      <footer className="border-t border-black/10 bg-white/95 px-3 pb-[max(.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center gap-2">
          <button className={iconBtn} onClick={() => go(-1)} disabled={page <= 1} aria-label="Previous page"><ChevronLeft /></button>
          <label className="flex-1"><span className="sr-only">Go to page</span><input type="range" min={1} max={pages || 1} value={page} onChange={(e) => setPage(Number(e.target.value))} className="w-full accent-[#0b4d0b]" /></label>
          <button className={iconBtn} onClick={() => go(1)} disabled={page >= pages} aria-label="Next page"><ChevronRight /></button>
        </div>
        <p className="text-center text-sm opacity-75" aria-live="polite">{pages ? `Page ${page} of ${pages} · ${pct}%` : ' '}</p>
      </footer>

      {showToc && (
        <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="Contents">
          <button className="flex-1 bg-black/40" onClick={() => setShowToc(false)} aria-label="Close contents" />
          <div className="flex w-full max-w-sm flex-col bg-white">
            <div className="flex items-center justify-between border-b border-black/10 p-3"><p className="font-serif text-xl font-semibold">Contents</p><button className={iconBtn} onClick={() => setShowToc(false)} aria-label="Close contents"><X /></button></div>
            <ol className="flex-1 overflow-y-auto p-2">{toc.map((t, i) => <li key={i}><button onClick={() => { setPage(t.page); setShowToc(false) }} className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-lg px-3 text-left hover:bg-black/5 ${t.page <= page && (toc[i + 1]?.page || 1e9) > page ? 'bg-green-50 font-semibold text-brand' : ''}`}><span>{t.title}</span><span className="text-sm opacity-70">{t.page}</span></button></li>)}</ol>
          </div>
        </div>
      )}
    </div>
  )
}

function Gate({ title, text }) {
  return (
    <div className="grid min-h-screen place-items-center bg-cream px-5 text-center">
      <div className="max-w-md"><h1 className="text-3xl font-bold">{title}</h1><p className="mt-3 opacity-80">{text}</p><Link to="/library" className={`${primary} mt-6`}>Go to my library</Link></div>
    </div>
  )
}
