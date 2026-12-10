import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Circle, Lock, PlayCircle, ChevronLeft, ChevronRight, Loader2, Clock, ListVideo, ShoppingCart } from 'lucide-react'
import { supabase } from './lib/supabase'
import { useSession } from './lib/auth'
import { primary, ghost } from './ui'
import { SignIn } from './library'

// Course player: full-screen, app-style. Video on top, lesson details and the lesson list below
// (side by side on big screens). Works with Bunny, YouTube, Vimeo or direct video files.
const ls = { get: (k) => { try { return localStorage.getItem(k) } catch { return null } }, set: (k, v) => { try { localStorage.setItem(k, v) } catch {} } }
const mins = (m) => (m ? (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60 ? `${m % 60}m` : ''}`.trim() : `${m} min`) : '')
const linkify = (t) => String(t || '').split(/(https?:\/\/\S+)/g).map((x, i) => (/^https?:\/\//.test(x) ? <a key={i} href={x} target="_blank" rel="noreferrer" className="break-all font-semibold text-brand underline">{x}</a> : x))

function Player({ lesson, startAt, onTime, onEnded }) {
  const v = useRef(null)
  const src = lesson?.src
  if (!lesson) return <div className="aspect-video w-full bg-black" />
  if (lesson.locked) return (
    <div className="grid aspect-video w-full place-items-center bg-black p-6 text-center text-white">
      <div><Lock className="mx-auto opacity-80" size={32} aria-hidden="true" /><p className="mt-2 font-semibold">This lesson is for students of this course</p></div>
    </div>
  )
  if (!src) return <div className="grid aspect-video w-full place-items-center bg-black p-6 text-center text-white/80">The video for this lesson isn't ready yet.</div>
  if (src.kind === 'video') return (
    <video key={lesson.id} ref={v} src={src.url} controls playsInline preload="metadata" controlsList="nodownload" disablePictureInPicture={false}
      onContextMenu={(e) => e.preventDefault()} className="aspect-video w-full bg-black"
      onLoadedMetadata={() => { if (startAt && v.current && startAt < v.current.duration - 5) v.current.currentTime = startAt }}
      onTimeUpdate={() => onTime?.(v.current?.currentTime || 0)} onEnded={onEnded} />
  )
  return (
    <div className="relative aspect-video w-full bg-black">
      <iframe key={lesson.id} src={src.url} title={lesson.title} className="absolute inset-0 h-full w-full" loading="lazy"
        allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
    </div>
  )
}

export default function Course() {
  const { slug } = useParams()
  const [sp, setSp] = useSearchParams()
  const session = useSession()
  const [d, setD] = useState(null), [err, setErr] = useState('')
  const [prog, setProg] = useState({}) // lesson_id -> { done, position_sec }
  const lastSave = useRef(0)

  useEffect(() => {
    if (session === undefined) return
    setErr('')
    fetch(`/api/course?slug=${encodeURIComponent(slug)}`, { headers: session ? { authorization: `Bearer ${session.access_token}` } : {}, cache: 'no-store' })
      .then((r) => r.json()).then((r) => (r.error ? setErr(r.error) : setD(r))).catch(() => setErr('Check your internet connection and try again.'))
  }, [slug, session?.access_token])

  useEffect(() => {
    if (!d?.owner || !session) return
    supabase.from('lesson_progress').select('lesson_id,done,position_sec').eq('product_id', d.product.id)
      .then(({ data }) => setProg(Object.fromEntries((data || []).map((r) => [r.lesson_id, r]))))
  }, [d?.owner, d?.product?.id, session?.user?.id])

  const lessons = d?.lessons || []
  // Which lesson is open: the one in the address, else where they left off, else the first unfinished one.
  const cur = useMemo(() => {
    if (!lessons.length) return null
    const want = sp.get('l') || ls.get(`eds-course-${slug}`)
    return lessons.find((l) => l.id === want && !l.locked) || lessons.find((l) => !l.locked && !prog[l.id]?.done) || lessons.find((l) => !l.locked) || lessons[0]
  }, [lessons, sp.get('l'), prog])
  const idx = cur ? lessons.indexOf(cur) : -1
  useEffect(() => { if (cur && !cur.locked) ls.set(`eds-course-${slug}`, cur.id) }, [cur?.id])

  const open = (l) => { setSp({ l: l.id }, { replace: true }); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const prev = lessons.slice(0, idx).reverse().find((l) => !l.locked)
  const next = lessons.slice(idx + 1).find((l) => !l.locked)
  const save = async (l, patch) => {
    if (!d?.owner || !session) return
    const row = { user_id: session.user.id, lesson_id: l.id, product_id: d.product.id, done: prog[l.id]?.done || false, position_sec: prog[l.id]?.position_sec || 0, ...patch, updated_at: new Date().toISOString() }
    setProg((p) => ({ ...p, [l.id]: row }))
    await supabase.from('lesson_progress').upsert(row)
  }
  const toggleDone = () => save(cur, { done: !prog[cur.id]?.done })
  const finish = async () => { await save(cur, { done: true }); if (next) open(next) }
  const onTime = (t) => { if (Date.now() - lastSave.current > 15000 && t > 3) { lastSave.current = Date.now(); save(cur, { position_sec: Math.floor(t) }) } }

  const doneCount = lessons.filter((l) => prog[l.id]?.done).length
  const pct = lessons.length ? Math.round((doneCount / lessons.length) * 100) : 0
  const groups = useMemo(() => {
    const g = []
    for (const l of lessons) { const k = l.module || ''; if (!g.length || g[g.length - 1].k !== k) g.push({ k, items: [] }); g[g.length - 1].items.push(l) }
    return g
  }, [lessons])

  const bar = (
    <header className="sticky top-0 z-20 flex h-[calc(3.5rem+env(safe-area-inset-top))] items-center gap-2 bg-[#081608] px-2 pt-[env(safe-area-inset-top)] text-white">
      <Link to="/library" className="grid h-12 w-12 shrink-0 place-items-center rounded-full hover:bg-white/10" aria-label="Back to my library"><ArrowLeft size={22} /></Link>
      <div className="min-w-0 flex-1 py-2">
        <p className="truncate text-sm font-semibold leading-tight">{d?.product?.title || 'Course'}</p>
        {d?.owner && lessons.length > 0 && <div className="mt-1 flex items-center gap-2"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/20" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Course progress"><div className="h-full rounded-full bg-green-400 transition-all" style={{ width: `${pct}%` }} /></div><span className="shrink-0 text-xs opacity-80">{pct}%</span></div>}
      </div>
    </header>
  )

  if (err) return <div className="min-h-dvh bg-cream">{bar}<div className="mx-auto max-w-md px-5 py-16 text-center"><p className="text-lg">{err}</p><Link to="/library" className={`${primary} mt-6`}>Go to my library</Link></div></div>
  if (!d || session === undefined) return <div className="min-h-dvh bg-cream">{bar}<div className="grid place-items-center py-24"><Loader2 className="animate-spin text-brand" size={36} aria-label="Loading course" /></div></div>
  if (!lessons.length) return <div className="min-h-dvh bg-cream">{bar}<div className="mx-auto max-w-md px-5 py-16 text-center"><ListVideo className="mx-auto text-brand" size={40} aria-hidden="true" /><p className="mt-3 text-lg">Lessons are being added to this course. Check back soon.</p></div></div>

  return (
    <div className="min-h-dvh overflow-x-clip bg-cream">
      {bar}
      <div className="lg:mx-auto lg:grid lg:max-w-7xl lg:grid-cols-[1fr_380px] lg:gap-6 lg:px-6 lg:py-6">
        <div className="min-w-0">
          {/* Video stays in view while scrolling the lesson list on phones */}
          <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-10 bg-black lg:static lg:overflow-hidden lg:rounded-2xl">
            <Player lesson={cur} startAt={prog[cur?.id]?.position_sec} onTime={onTime} onEnded={finish} />
          </div>
          <div className="px-4 py-4 lg:px-0">
            {cur?.module && <p className="text-xs font-semibold uppercase tracking-wide text-brand">{cur.module}</p>}
            <h1 className="mt-1 text-xl font-bold leading-snug sm:text-2xl">{cur?.title}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm opacity-70">
              <span>Lesson {idx + 1} of {lessons.length}</span>{cur?.duration_min ? <span className="inline-flex items-center gap-1"><Clock size={14} aria-hidden="true" />{mins(cur.duration_min)}</span> : null}{cur?.is_preview && !d.owner && <span className="font-semibold text-brand">Free preview</span>}
            </p>

            {d.owner ? (
              <div className="mt-4 grid grid-cols-[auto_1fr_auto] gap-2">
                <button onClick={() => prev && open(prev)} disabled={!prev} className="grid h-12 w-12 place-items-center rounded-xl border border-black/15 bg-white disabled:opacity-30" aria-label="Previous lesson"><ChevronLeft /></button>
                {prog[cur.id]?.done
                  ? <button onClick={toggleDone} className={`${ghost} min-h-12 w-full !rounded-xl`}><CheckCircle2 size={18} className="text-brand" aria-hidden="true" /> Done · tap to undo</button>
                  : <button onClick={finish} className={`${primary} min-h-12 w-full !rounded-xl`}><CheckCircle2 size={18} aria-hidden="true" /> {next ? 'Done, next lesson' : 'Mark as done'}</button>}
                <button onClick={() => next && open(next)} disabled={!next} className="grid h-12 w-12 place-items-center rounded-xl border border-black/15 bg-white disabled:opacity-30" aria-label="Next lesson"><ChevronRight /></button>
              </div>
            ) : (
              <div className="mt-4 rounded-2xl border border-black/10 bg-white p-4">
                {d.signedIn
                  ? <><p className="font-semibold">This email hasn't bought this course yet.</p><p className="mt-1 text-sm opacity-75">Bought it with another email? Sign out in your library and sign in with that one.</p></>
                  : <p className="font-semibold">Bought this course? Sign in with the email you paid with to watch every lesson.</p>}
                <div className="mt-3 flex flex-wrap gap-2"><Link to={`/shop/${slug}`} className={`${primary} flex-1`}><ShoppingCart size={18} aria-hidden="true" /> Get the course</Link></div>
                {!d.signedIn && <div className="mt-4"><SignIn compact /></div>}
              </div>
            )}

            {cur?.notes && <div className="mt-5 rounded-2xl border border-black/10 bg-white p-4"><h2 className="mb-2 font-semibold">Lesson notes</h2><p className="whitespace-pre-line break-words leading-relaxed opacity-85">{linkify(cur.notes)}</p></div>}
          </div>
        </div>

        <aside className="px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] lg:px-0">
          <div className="overflow-hidden rounded-2xl border border-black/10 bg-white lg:sticky lg:top-20 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto">
            <div className="flex items-center justify-between gap-2 border-b border-black/10 p-4"><h2 className="font-semibold">Course content</h2>{d.owner && <span className="text-sm opacity-70">{doneCount}/{lessons.length} done</span>}</div>
            {groups.map((g, gi) => (
              <div key={gi}>
                {g.k && <p className="bg-black/[0.03] px-4 py-2 text-xs font-semibold uppercase tracking-wide opacity-70">{g.k}</p>}
                <ul>{g.items.map((l) => {
                  const on = l.id === cur?.id, done = prog[l.id]?.done
                  return (
                    <li key={l.id}>
                      <button onClick={() => !l.locked && open(l)} disabled={l.locked} aria-current={on ? 'true' : undefined}
                        className={`flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left transition ${on ? 'bg-green-50' : 'hover:bg-black/[0.03]'} disabled:cursor-not-allowed`}>
                        <span className="shrink-0">{l.locked ? <Lock size={18} className="opacity-50" aria-label="Locked" /> : done ? <CheckCircle2 size={20} className="text-brand" aria-label="Done" /> : on ? <PlayCircle size={20} className="text-brand" aria-hidden="true" /> : <Circle size={20} className="opacity-30" aria-hidden="true" />}</span>
                        <span className="min-w-0 flex-1"><span className={`block text-sm leading-snug ${on ? 'font-semibold' : ''} ${l.locked ? 'opacity-60' : ''}`}>{l.title}</span>
                          <span className="text-xs opacity-60">{[mins(l.duration_min), l.is_preview && !d.owner ? 'Free preview' : ''].filter(Boolean).join(' · ')}</span></span>
                      </button>
                    </li>
                  )
                })}</ul>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  )
}
