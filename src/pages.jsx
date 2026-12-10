import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Download, ShieldCheck, Zap, Search, ShoppingBag, Check, ChevronDown, MousePointerClick, CreditCard, X, BookOpen, PlayCircle, Lock } from 'lucide-react'
import { useProducts, useSales, isNew, savePct, byBest, sorters } from './lib/data'
import { useMoney } from './lib/money'
import { useRows, useSite } from './lib/site'
import { useCart } from './lib/cart'
import { Newsletter } from './Layout'
import { Cover, Reveal, primary, ghost } from './ui'
import { CategoryCards } from './categories'
import { supabase } from './lib/supabase'

const types = [['ebook', 'Books'], ['template', 'Templates'], ['guide', 'Guides'], ['course', 'Courses']]
const Skeleton = () => <div className="h-80 animate-pulse rounded-2xl bg-black/5" />
const wrap = 'mx-auto max-w-6xl px-5'

// Small text badges (never colour alone). `hot` is only passed for products with real paid sales.
const badgeStyle = { New: 'bg-white text-brand', Hot: 'bg-accent text-white', Featured: 'bg-brand text-white', Free: 'bg-amber-300 text-ink', Save: 'bg-ink text-white' }
export function badgesFor(p, { hot = false, featured = true } = {}) {
  const b = []
  if (p.price_kobo === 0) b.push(['Free', 'Free'])
  if (hot) b.push(['Hot', '🔥 Hot'])
  if (isNew(p)) b.push(['New', 'New'])
  if (featured && p.is_featured) b.push(['Featured', '★ Featured'])
  const pct = savePct(p)
  if (pct > 0) b.push(['Save', `Save ${pct}%`])
  return b.slice(0, 3)
}
const Badges = ({ list }) => list.length > 0 && (
  <ul className="pointer-events-none absolute left-3 top-3 z-10 flex flex-wrap gap-1.5" aria-label="Product labels">
    {list.map(([k, t]) => <li key={k} className={`rounded-full px-2.5 py-1 text-xs font-bold shadow-sm ${badgeStyle[k]}`}>{t}</li>)}
  </ul>
)

function AddButton({ p, size = 'sm' }) {
  const { add, items } = useCart()
  const inCart = items.some((i) => i.id === p.id)
  const pad = size === 'lg' ? 'px-6 py-3' : 'px-4 py-2.5 text-sm'
  return <button onClick={() => add(p)} disabled={inCart} className={`inline-flex min-h-11 items-center gap-2 rounded-full bg-brand font-semibold text-white shadow-sm transition hover:bg-brand-dark active:scale-95 disabled:bg-green-100 disabled:text-brand ${pad}`}>{inCart ? <><Check size={16} /> In cart</> : <><ShoppingBag size={16} /> Add to cart</>}</button>
}
const Price = ({ p, big }) => {
  const { fmt } = useMoney()
  return <div><span className={`font-semibold ${big ? 'text-2xl' : ''}`}>{fmt(p)}</span>{p.compare_at_price_kobo > p.price_kobo && <span className="ml-2 text-sm line-through opacity-70"><span className="sr-only">Was </span>{fmt(p, 'compare')}</span>}</div>
}

function Card({ p, badges = badgesFor(p) }) {
  return (
    <div className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-black/10 bg-white transition duration-300 hover:-translate-y-1 hover:shadow-xl">
      <Badges list={badges} />
      <Link to={`/shop/${p.slug}`} className="block aspect-[4/3] overflow-hidden" tabIndex={-1} aria-hidden="true"><div className="h-full w-full transition duration-500 group-hover:scale-105"><Cover p={p} /></div></Link>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <Link to={`/shop/${p.slug}`} className="-my-2 block py-2 font-serif text-xl leading-snug underline-offset-4 hover:text-brand hover:underline">{p.title}</Link>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2"><Price p={p} /><AddButton p={p} /></div>
      </div>
    </div>
  )
}

function FeaturedCard({ p }) {
  return (
    <div className="group relative grid h-full overflow-hidden rounded-3xl border border-black/10 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl sm:grid-cols-2">
      <Badges list={badgesFor(p, { featured: false })} />
      <Link to={`/shop/${p.slug}`} tabIndex={-1} aria-hidden="true" className="block aspect-[4/3] overflow-hidden bg-black/5 sm:aspect-auto sm:min-h-72"><div className="h-full w-full transition duration-500 group-hover:scale-105"><Cover p={p} /></div></Link>
      <div className="flex flex-col gap-3 p-6">
        <p className="text-xs font-bold uppercase tracking-widest text-accent">★ Featured</p>
        <Link to={`/shop/${p.slug}`} className="-my-2 block py-2 font-serif text-2xl font-bold leading-tight underline-offset-4 hover:text-brand hover:underline">{p.title}</Link>
        {p.subtitle && <p className="opacity-75">{p.subtitle}</p>}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-2"><Price p={p} big /><AddButton p={p} /></div>
      </div>
    </div>
  )
}

// Swipeable row on phones (snap, with the next card peeking in), a grid from tablet up.
function Row({ list, render }) {
  return (
    <div className="-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-4 [scrollbar-width:thin] md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0 md:pb-0">
      {list.map((p, i) => <div key={p.id} className="w-[78%] shrink-0 snap-start sm:w-[46%] md:w-auto"><Reveal delay={(i % 3) * 0.06}>{render(p)}</Reveal></div>)}
    </div>
  )
}
function Section({ id, title, sub, to, children }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className={`${wrap} scroll-mt-20 pb-16`}>
      <div className="mb-6 flex items-end justify-between gap-4">
        <div><h2 id={`${id}-h`} className="text-3xl font-bold">{title}</h2>{sub && <p className="mt-1 opacity-70">{sub}</p>}</div>
        {to && <Link to={to} className="inline-flex min-h-11 shrink-0 items-center gap-1 font-semibold text-brand underline-offset-4 hover:underline">View all <ArrowRight size={16} /></Link>}
      </div>
      {children}
    </section>
  )
}

function Grid({ list, sales, empty }) {
  if (!list) return <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((i) => <Skeleton key={i} />)}</div>
  if (!list.length) return <div className="py-16 text-center"><p className="opacity-70">{empty || 'No products match. Try another search or type.'}</p><Link to="/shop" className={`${ghost} mt-5`}>See everything in the shop</Link></div>
  return <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{list.map((p, i) => <Reveal key={p.id} delay={(i % 3) * 0.08}><Card p={p} badges={badgesFor(p, { hot: sales?.[p.id] > 0 })} /></Reveal>)}</div>
}

const heroBtn = 'inline-flex items-center gap-2 rounded-full px-7 py-3.5 font-semibold transition active:scale-95'
function Hero() {
  const { s } = useSite()
  const reduce = useReducedMotion()
  // Background video is decoration: start it only after the page has loaded, and skip it on data-saver or 2G/3G.
  const [vid, setVid] = useState(false)
  useEffect(() => {
    const c = typeof navigator !== 'undefined' && navigator.connection
    if (c && (c.saveData || /(^|-)(2g|3g)$/.test(c.effectiveType || ''))) return
    const go = () => setTimeout(() => setVid(true), 600)
    if (document.readyState === 'complete') { go(); return }
    window.addEventListener('load', go, { once: true }); return () => window.removeEventListener('load', go)
  }, [])
  const words = (s.hero_headline || '').split(' ')
  return (
    <section className="relative isolate flex min-h-[88vh] items-center overflow-hidden bg-brand-dark text-white">
      <div className="hero-bg absolute inset-0 -z-30" />
      {vid && !reduce && <video className="absolute inset-0 -z-20 h-full w-full object-cover" src={s.hero_video_url} autoPlay muted loop playsInline preload="auto" aria-hidden="true" onError={() => setVid(false)} />}
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-black/55 via-brand-dark/60 to-brand-dark/90" />
      {!reduce && [['-left-20 top-10 h-72 w-72 bg-accent/25', 24], ['-right-24 bottom-0 h-96 w-96 bg-green-400/20', -28]].map(([c, d], i) => <motion.div key={i} className={`absolute -z-10 rounded-full blur-3xl ${c}`} animate={{ y: [0, d, 0], x: [0, d / 2, 0] }} transition={{ duration: 9 + i * 3, repeat: Infinity, ease: 'easeInOut' }} />)}
      <div className={`${wrap} py-24 text-center`}>
        <motion.span initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="inline-block rounded-full bg-accent px-3 py-1 text-xs font-semibold">Instant downloads · Secure checkout</motion.span>
        <h1 className="mx-auto mt-6 max-w-4xl text-[clamp(2.4rem,8vw,5rem)] font-bold leading-[1.05]">{words.map((w, i) => <motion.span key={i} className="mr-[0.25em] inline-block" initial={{ y: 18 }} animate={{ y: 0 }} transition={{ delay: i * 0.05, duration: 0.5 }}>{w}</motion.span>)}</h1>
        <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }} className="mx-auto mt-6 max-w-2xl text-lg text-white/85 sm:text-xl">{s.hero_subtext}</motion.p>
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.85 }} className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/shop" className={`${heroBtn} bg-accent text-white shadow-lg hover:bg-red-600`}>See all products <ArrowRight size={18} /></Link>
          <a href="#how" className={`${heroBtn} border border-white/50 text-white hover:bg-white/10`}>How buying works</a>
        </motion.div>
        <motion.ul initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1 }} className="mt-10 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-white/80">
          {[[Download, 'Instant PDF download'], [ShieldCheck, 'Secure payment'], [Zap, 'Read on any device']].map(([I, t]) => <li key={t} className="flex items-center gap-2"><I size={16} /> {t}</li>)}
        </motion.ul>
      </div>
      <a href="#home-start" aria-label="Scroll to products" className="absolute bottom-4 left-1/2 grid h-11 w-11 -translate-x-1/2 place-items-center text-white/85"><motion.span animate={{ y: [0, 8, 0] }} transition={{ repeat: Infinity, duration: 1.6 }} className="block"><ChevronDown /></motion.span></a>
    </section>
  )
}

export function Home() {
  const products = useProducts()
  const sales = useSales()
  const tm = useRows('testimonials')
  const faqs = useRows('faqs')
  const all = products || []
  const featured = all.filter((p) => p.is_featured).slice(0, 4)
  const fIds = new Set(featured.map((p) => p.id))
  // Avoid repeating featured products further down when there is enough else to show.
  const notF = (list) => (list.filter((p) => !fIds.has(p.id)).length ? list.filter((p) => !fIds.has(p.id)) : list)
  const hottest = sales ? notF(all.filter((p) => sales[p.id] > 0)).sort(byBest(sales)).slice(0, 6) : []
  const fresh = all.filter(isNew)
  const latest = notF(fresh.length ? fresh : all).slice(0, 6)
  const realTm = (tm || []).filter((t) => t.is_published !== false && t.quote)
  const faqList = (faqs || []).filter((r) => r.is_published !== false).slice(0, 4)
  return (
    <>
      <Hero />
      <section id="home-start" aria-label="Why buy from us" className={`${wrap} scroll-mt-20 grid gap-4 py-12 sm:grid-cols-3`}>
        {[[Download, 'Instant download', 'Get your files the moment you pay.'], [ShieldCheck, 'Secure payment', 'Powered by Flutterwave. We never see your card.'], [Zap, 'Works anywhere', 'Read on phone, tablet or computer.']].map(([I, t, d]) => (
          <Reveal key={t}><div className="flex gap-4 rounded-2xl border border-black/10 bg-white p-5"><I className="shrink-0 text-brand" aria-hidden="true" /><div><p className="font-semibold">{t}</p><p className="opacity-80">{d}</p></div></div></Reveal>
        ))}
      </section>

      {featured.length > 0 && <Section id="featured" title="Featured" sub="Hand-picked favourites to start with." to="/shop?featured=1">
        <div className={`grid gap-6 ${featured.length > 1 ? 'lg:grid-cols-2' : ''}`}>{featured.map((p, i) => <Reveal key={p.id} delay={i * 0.06}><FeaturedCard p={p} /></Reveal>)}</div>
      </Section>}

      <Section id="types" title="Shop by type" sub="Find the right kind of help, fast.">
        <CategoryCards products={products} />
      </Section>

      {hottest.length > 0 && <Section id="hottest" title="Best sellers" sub="What customers are buying most." to="/shop?sort=best">
        <Row list={hottest} render={(p) => <Card p={p} badges={badgesFor(p, { hot: true })} />} />
      </Section>}

      <Section id="latest" title={fresh.length ? 'New arrivals' : 'Latest products'} sub={fresh.length ? 'Fresh on the shelf this month.' : undefined} to="/shop?sort=new">
        {products ? (latest.length ? <Row list={latest} render={(p) => <Card p={p} badges={badgesFor(p, { hot: sales?.[p.id] > 0 })} />} /> : <p className="py-10 text-center opacity-75">New products are on the way. Check back soon.</p>)
          : <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((i) => <Skeleton key={i} />)}</div>}
      </Section>

      <Section id="how" title="How it works" sub="Buying takes about a minute.">
        <ol className="grid gap-4 sm:grid-cols-3">
          {[[MousePointerClick, 'Choose', 'Pick a book, course, template or guide and add it to your cart.'], [CreditCard, 'Pay securely', 'Pay with card, bank transfer or USSD through Flutterwave.'], [Download, 'Download', 'Your download opens straight away and we email you the link.']].map(([I, t, d], i) => (
            <li key={t}><Reveal delay={i * 0.06}><div className="flex h-full gap-4 rounded-2xl border border-black/10 bg-white p-5"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand font-bold text-white" aria-hidden="true">{i + 1}</span><div><p className="flex items-center gap-2 font-semibold"><I size={18} className="text-brand" aria-hidden="true" /> {t}</p><p className="mt-1 opacity-80">{d}</p></div></div></Reveal></li>
          ))}
        </ol>
      </Section>

      {realTm.length > 0 && <Section id="reviews" title="What readers say">
        <div className="grid gap-4 md:grid-cols-3">{realTm.map((t) => <Reveal key={t.id}><figure className="h-full rounded-2xl border border-black/10 bg-white p-6"><blockquote className="opacity-85">“{t.quote}”</blockquote><figcaption className="mt-4 font-semibold">{t.author_name}</figcaption></figure></Reveal>)}</div>
      </Section>}

      <section aria-labelledby="nl-h" className={`${wrap} pb-16`}>
        <div className="rounded-3xl bg-brand-dark p-8 text-white md:flex md:items-center md:justify-between md:gap-10 md:p-10">
          <div className="max-w-md"><h2 id="nl-h" className="text-3xl font-bold">Be first to hear about new releases</h2><p className="mt-2 text-white/80">One short email when something new drops, plus occasional discounts. No spam.</p></div>
          <div className="mt-2 w-full md:max-w-md"><Newsletter /></div>
        </div>
      </section>

      {faqList.length > 0 && <Section id="faq-preview" title="Questions" to="/faq">
        <div className="space-y-3">{faqList.map((r) => <details key={r.id} className="rounded-2xl border border-black/10 bg-white p-5"><summary className="min-h-6 cursor-pointer list-none font-serif text-lg font-semibold marker:hidden">{r.question}</summary><p className="mt-3 whitespace-pre-line opacity-80">{r.answer}</p></details>)}</div>
      </Section>}
    </>
  )
}

const sortOpts = [['new', 'Newest'], ['best', 'Best selling'], ['low', 'Price: low to high'], ['high', 'Price: high to low']]
export function Shop() {
  const products = useProducts()
  const sales = useSales()
  const [sp, setSp] = useSearchParams()
  const [q, setQ] = useState(sp.get('q') || '')
  const type = sp.get('type') || ''
  const sort = sp.get('sort') || 'new'
  const featured = sp.get('featured') === '1'
  const setParam = (k, v) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); setSp(n, { replace: true }) }
  const needle = q.trim().toLowerCase()
  const list = products && products
    .filter((p) => (!type || p.product_type === type) && (!featured || p.is_featured) && (!needle || `${p.title} ${p.subtitle || ''}`.toLowerCase().includes(needle)))
    .sort(sort === 'best' ? byBest(sales) : sorters[sort] || sorters.new)
  const chip = (on) => `min-h-11 rounded-full border px-4 py-2 text-sm font-medium transition ${on ? 'border-brand bg-brand text-white' : 'border-black/15 bg-white hover:bg-black/5'}`
  return (
    <div className={`${wrap} py-12`}>
      <h1 className="text-4xl font-bold md:text-5xl">Shop</h1>
      <div className="my-8 space-y-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by type">
          <button className={chip(!type)} aria-pressed={!type} onClick={() => setParam('type', '')}>All</button>
          {(products ? types.filter(([t]) => products.some((p) => p.product_type === t)) : types).map(([t, l]) => <button key={t} className={chip(type === t)} aria-pressed={type === t} onClick={() => setParam('type', t)}>{l}</button>)}
          {featured && <button className={chip(true)} onClick={() => setParam('featured', '')} aria-label="Remove featured filter">★ Featured <X size={14} aria-hidden="true" /></button>}
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="relative flex-1"><span className="sr-only">Search products</span><Search size={18} className="absolute left-3 top-3.5 opacity-50" aria-hidden="true" /><input type="search" value={q} onChange={(e) => { setQ(e.target.value); setParam('q', e.target.value.trim()) }} placeholder="Search products" className="min-h-12 w-full rounded-full border border-black/15 bg-white py-3 pl-10 pr-4" /></label>
          <label className="flex items-center gap-2 text-sm font-medium"><span className="shrink-0">Sort by</span><select value={sort} onChange={(e) => setParam('sort', e.target.value === 'new' ? '' : e.target.value)} className="min-h-12 rounded-full border border-black/15 bg-white px-4">{sortOpts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        </div>
        {list && <p className="text-sm opacity-70" role="status" aria-live="polite">{list.length} {list.length === 1 ? 'product' : 'products'}</p>}
      </div>
      <Grid list={list} sales={sales} empty={type && products && !products.some((p) => p.product_type === type) ? `${(types.find(([t]) => t === type) || [, 'These'])[1]} are coming soon. Have a look at what's ready now.` : undefined} />
    </div>
  )
}

const typeName = { ebook: 'Book', template: 'Template', guide: 'Guide', course: 'Course' }
const perksFor = (d) => d === 'course'
  ? [[PlayCircle, 'Watch in your online library, on any device'], [Zap, 'Learn at your own pace, picks up where you stopped'], [Check, 'Pay once, keep forever']]
  : d === 'reader'
  ? [[BookOpen, 'Read instantly in your online library'], [Zap, 'On phone, tablet or computer, picks up where you stopped'], [Check, 'Pay once, keep forever']]
  : d === 'both'
    ? [[BookOpen, 'Read online in your library, or download the PDF'], [Zap, 'On phone, tablet or computer'], [Check, 'Pay once, keep forever']]
    : [[Download, 'Instant download after payment'], [Zap, 'Read on phone, tablet or computer'], [Check, 'Pay once, keep forever']]

// Course curriculum on the product page: module and lesson titles with lengths. Free previews can be watched straight away.
function Outline({ slug }) {
  const [rows, setRows] = useState(null)
  useEffect(() => { supabase?.rpc('course_outline', { p_slug: slug }).then(({ data }) => setRows(data || [])) }, [slug])
  if (!rows?.length) return null
  const total = rows.reduce((t, r) => t + (r.duration_min || 0), 0)
  const groups = []
  for (const r of rows) { const k = r.module || ''; if (!groups.length || groups[groups.length - 1].k !== k) groups.push({ k, items: [] }); groups[groups.length - 1].items.push(r) }
  const len = (m) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60 ? `${m % 60}m` : ''}`.trim() : `${m} min`)
  return (
    <div>
      <h2 className="text-2xl font-bold">What's inside</h2>
      <p className="mt-1 opacity-75">{rows.length} lesson{rows.length === 1 ? '' : 's'}{groups.filter((g) => g.k).length > 1 ? ` in ${groups.length} modules` : ''}{total ? ` · ${len(total)} of video` : ''}</p>
      <div className="mt-3 overflow-hidden rounded-2xl border border-black/10 bg-white">
        {groups.map((g, i) => (
          <div key={i}>
            {g.k && <p className="bg-black/[0.03] px-4 py-2 text-xs font-semibold uppercase tracking-wide opacity-70">{g.k}</p>}
            <ul className="divide-y divide-black/5">{g.items.map((l) => (
              <li key={l.id} className="flex items-center gap-3 px-4 py-3">
                {l.is_preview ? <PlayCircle size={18} className="shrink-0 text-brand" aria-hidden="true" /> : <Lock size={16} className="shrink-0 opacity-40" aria-hidden="true" />}
                <span className="min-w-0 flex-1 text-sm leading-snug">{l.title}</span>
                {l.is_preview ? <Link to={`/learn/${slug}?l=${l.id}`} className="shrink-0 text-sm font-semibold text-brand underline-offset-4 hover:underline">Watch free</Link> : l.duration_min ? <span className="shrink-0 text-xs opacity-60">{len(l.duration_min)}</span> : null}
              </li>
            ))}</ul>
          </div>
        ))}
      </div>
    </div>
  )
}

export function Product() {
  const { slug } = useParams()
  const products = useProducts()
  const { add, items } = useCart()
  const { fmt } = useMoney()
  const nav = useNavigate()
  if (!products) return <div className={`${wrap} grid gap-10 py-12 md:grid-cols-2`}><Skeleton /><Skeleton /></div>
  const p = products.find((x) => x.slug === slug)
  if (!p) return <NotFound what="product" />
  const inCart = items.some((i) => i.id === p.id)
  const pct = savePct(p)
  const free = p.price_kobo === 0
  return (
    <div className={`${wrap} py-8 md:py-12`}>
      <Link to="/shop" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand underline-offset-4 hover:underline">← Back to shop</Link>
      <div className="mt-4 grid gap-10 md:grid-cols-2">
        <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="aspect-square overflow-hidden rounded-3xl bg-black/5 shadow-xl"><Cover p={p} eager sizes="(min-width: 1024px) 560px, 100vw" /></motion.div>
        <div className="flex flex-col gap-5">
          <span className="w-fit rounded-full bg-accent px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white">{typeName[p.product_type] || p.product_type}</span>
          <h1 className="break-words text-3xl font-bold leading-tight sm:text-4xl md:text-5xl">{p.title}</h1>
          {p.subtitle && <p className="text-xl text-brand">{p.subtitle}</p>}
          <div className="rounded-2xl border border-black/10 bg-white p-5">
            <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-3xl font-semibold">{fmt(p)}</span>
              {p.compare_at_price_kobo > p.price_kobo && <span className="text-lg line-through opacity-70"><span className="sr-only">Was </span>{fmt(p, 'compare')}</span>}
              {pct > 0 && <span className="rounded-full bg-ink px-2.5 py-1 text-xs font-bold text-white">You save {pct}%</span>}
            </p>
            <ul className="mt-4 space-y-2">{perksFor(p.delivery).map(([I, t]) => <li key={t} className="flex items-center gap-2"><I size={16} className="shrink-0 text-brand" aria-hidden="true" /> {t}</li>)}</ul>
            <div className="mt-5 flex flex-wrap gap-3">
              <button className={`${primary} flex-1 whitespace-nowrap`} onClick={() => { if (!inCart) add(p); nav('/checkout') }}>{free ? 'Get it free' : `Buy now · ${fmt(p)}`}</button>
              <button className={ghost} onClick={() => add(p)} disabled={inCart}>{inCart ? <><Check size={16} /> In your cart</> : 'Add to cart'}</button>
            </div>
            <p className="mt-4 flex items-start gap-2 opacity-80"><ShieldCheck size={16} className="mt-0.5 shrink-0" aria-hidden="true" /> Secure payment with Flutterwave (card, bank transfer or USSD). {p.delivery === 'course' ? 'Right after you pay, the course is waiting in your library.' : p.delivery === 'reader' ? 'Right after you pay, the book is waiting in your library.' : 'Your download opens right after you pay, and we email you the link.'}</p>
          </div>
          {p.description && <div><h2 className="mb-2 text-2xl font-bold">About this {(typeName[p.product_type] || 'product').toLowerCase()}</h2><p className="max-w-prose whitespace-pre-line break-words leading-relaxed opacity-85">{p.description}</p></div>}
          {p.product_type === 'course' && <Outline slug={p.slug} />}
          <div className="h-20 md:hidden" aria-hidden="true" />
        </div>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-black/10 bg-white/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(0,0,0,.08)] backdrop-blur md:hidden">
        <div className="mx-auto flex max-w-md items-center gap-3">
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{p.title}</p><p className="font-semibold">{fmt(p)}</p></div>
          <button className={`${primary} shrink-0 px-5`} onClick={() => { if (!inCart) add(p); nav('/checkout') }}>{free ? 'Get it free' : 'Buy now'}</button>
        </div>
      </div>
    </div>
  )
}

const steps = ['Cart', 'Details', 'Pay', 'Download']
function Steps({ at }) {
  return (
    <ol className="mb-8 flex items-center gap-2 text-xs font-semibold sm:text-sm" aria-label="Checkout progress">
      {steps.map((t, i) => (
        <li key={t} className="flex flex-1 items-center gap-2" aria-current={i === at ? 'step' : undefined}>
          <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${i < at ? 'bg-brand text-white' : i === at ? 'bg-accent text-white' : 'border border-black/20 bg-white text-ink/70'}`}>{i < at ? <Check size={14} aria-label="done" /> : i + 1}</span>
          <span className={i === at ? '' : 'opacity-70'}>{t}</span>
          {i < steps.length - 1 && <span className="h-px flex-1 bg-black/15" aria-hidden="true" />}
        </li>
      ))}
    </ol>
  )
}

const friendly = (msg) => {
  if (!msg) return 'Something went wrong on our side. Please try again in a moment.'
  if (/valid email/i.test(msg)) return 'Please check your email address. It should look like name@example.com.'
  if (/not found/i.test(msg)) return 'One of the items in your cart is no longer available. Remove it and try again.'
  if (/not switched on/i.test(msg)) return 'Payments are paused for a moment. Please try again later or contact us.'
  return msg
}

export function Checkout() {
  const { items, remove } = useCart()
  const { fmt, fmtTotal, charge, note } = useMoney()
  const total = charge(items).minor
  const [email, setEmail] = useState(''), [name, setName] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  async function pay(e) {
    e.preventDefault(); setBusy(true); setErr('')
    try {
      const r = await fetch('/api/checkout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, name, ids: items.map((i) => i.id) }) })
      const j = await r.json()
      if (j.link) { window.location.href = j.link; return }
      setErr(friendly(j.error))
    } catch { setErr("We couldn't reach the payment page. Check your internet connection and try again.") }
    setBusy(false)
  }
  if (!items.length) return <div className={`${wrap} py-24 text-center`}><h1 className="text-3xl font-bold">Your cart is empty</h1><p className="mt-2 opacity-70">Pick something you like and it will show up here.</p><Link to="/shop" className={`${primary} mt-6`}>Browse the shop</Link></div>
  const inp = 'mt-1 min-h-12 w-full rounded-xl border border-black/20 bg-white px-4 py-3 text-base'
  return (
    <div className={`${wrap} max-w-4xl py-10`}>
      <Steps at={1} />
      <div className="grid gap-8 md:grid-cols-2">
        <section aria-labelledby="sum-h" className="h-fit rounded-2xl border border-black/10 bg-white p-6 md:order-last md:sticky md:top-24">
          <h2 id="sum-h" className="mb-2 text-xl font-semibold">Order summary</h2>
          {items.map((i) => <div key={i.id} className="flex items-center justify-between gap-3 border-b border-black/5 py-3"><span className="min-w-0">{i.title}</span><span className="flex shrink-0 items-center gap-3">{fmt(i)}<button type="button" onClick={() => remove(i.id)} className="min-h-11 text-sm font-medium text-accent underline-offset-4 hover:underline" aria-label={`Remove ${i.title}`}>Remove</button></span></div>)}
          <p className="mt-4 flex justify-between text-lg font-semibold"><span>Total</span><span>{fmtTotal(items)}</span></p>
          {note(items) && <p className="mt-2 text-sm opacity-70">{note(items)}</p>}
          <p className="mt-3 opacity-80">PDF downloads · No delivery fees · Pay once, keep forever</p>
        </section>
        <form onSubmit={pay} className="space-y-4" noValidate={false}>
          <h1 className="text-3xl font-bold">Your details</h1>
          <label className="block text-sm font-semibold">Email address
            <input required type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" aria-describedby="email-help" className={inp} />
            <span id="email-help" className="mt-1 block text-base font-normal opacity-80">Only used to send your download link. No spam.</span>
          </label>
          <label className="block text-sm font-semibold">Full name <span className="font-normal opacity-70">(optional)</span>
            <input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={inp} />
          </label>
          {err && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">{err}</p>}
          <button disabled={busy} className={`${primary} w-full disabled:opacity-60`}>{busy ? 'Opening secure payment…' : total === 0 ? 'Get it free' : `Pay ${fmtTotal(items)} securely`}</button>
          <p className="flex items-start gap-2 opacity-80"><ShieldCheck size={16} className="mt-1 shrink-0" aria-hidden="true" /> You'll pay on Flutterwave's secure page by card, bank transfer or USSD. We never see your card details.</p>
          <div className="rounded-2xl bg-green-50 p-4">
            <p className="font-semibold text-brand">What happens after I pay?</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5 opacity-85">
              <li>You come straight back here and your download is ready.</li>
              <li>We also email the download link to you, so you can find it later.</li>
              <li>Faulty file or any problem? <Link to="/contact" className="font-semibold underline">Contact us</Link> and we'll fix it.</li>
            </ol>
          </div>
        </form>
      </div>
    </div>
  )
}

export function NotFound({ what = 'page' }) {
  return (
    <div className={`${wrap} py-24 text-center`}>
      <p className="text-6xl" aria-hidden="true">📚</p>
      <h1 className="mt-4 text-4xl font-bold">We can't find that {what}</h1>
      <p className="mx-auto mt-3 max-w-md opacity-75">It may have moved or the link may be mistyped. Everything we sell is in the shop.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3"><Link to="/shop" className={primary}>Browse the shop</Link><Link to="/" className={ghost}>Go home</Link></div>
    </div>
  )
}
