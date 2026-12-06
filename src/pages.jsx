import { useState } from 'react'
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Download, ShieldCheck, Zap, Search, ShoppingBag, Check, ChevronDown } from 'lucide-react'
import { useProducts } from './lib/data'
import { useMoney } from './lib/money'
import { useRows, useSite } from './lib/site'
import { useCart } from './lib/cart'
import { Cover, Reveal, primary, ghost } from './ui'

const types = [['ebook', 'Books'], ['template', 'Templates'], ['guide', 'Guides'], ['course', 'Courses']]
const Skeleton = () => <div className="h-80 animate-pulse rounded-2xl bg-black/5" />
const wrap = 'mx-auto max-w-6xl px-5'

function Card({ p }) {
  const { add, items } = useCart()
  const { fmt } = useMoney()
  const inCart = items.some((i) => i.id === p.id)
  return (
    <div className="group flex h-full flex-col overflow-hidden rounded-2xl border border-black/10 bg-white transition duration-300 hover:-translate-y-1 hover:shadow-xl">
      <Link to={`/shop/${p.slug}`} className="block aspect-[4/3] overflow-hidden"><div className="h-full w-full transition duration-500 group-hover:scale-105"><Cover p={p} /></div></Link>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <Link to={`/shop/${p.slug}`} className="font-serif text-xl leading-snug underline-offset-4 hover:text-brand hover:underline">{p.title}</Link>
        <div className="mt-auto flex items-center justify-between">
          <div><span className="font-semibold">{fmt(p)}</span>{p.compare_at_price_kobo > p.price_kobo && <span className="ml-2 text-sm line-through opacity-50">{fmt(p, 'compare')}</span>}</div>
          <button onClick={() => add(p)} disabled={inCart} className="inline-flex items-center gap-2 rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-dark active:scale-95 disabled:bg-green-100 disabled:text-brand">{inCart ? <><Check size={16} /> In cart</> : <><ShoppingBag size={16} /> Add to cart</>}</button>
        </div>
      </div>
    </div>
  )
}

function Grid({ list }) {
  if (!list) return <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((i) => <Skeleton key={i} />)}</div>
  if (!list.length) return <p className="py-16 text-center opacity-60">No products found.</p>
  return <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{list.map((p, i) => <Reveal key={p.id} delay={(i % 3) * 0.08}><Card p={p} /></Reveal>)}</div>
}

const heroBtn = 'inline-flex items-center gap-2 rounded-full px-7 py-3.5 font-semibold transition active:scale-95'
function Hero() {
  const { s } = useSite()
  const reduce = useReducedMotion()
  const [vid, setVid] = useState(() => !(typeof navigator !== 'undefined' && navigator.connection?.saveData))
  const words = (s.hero_headline || '').split(' ')
  return (
    <section className="relative isolate flex min-h-[88vh] items-center overflow-hidden bg-brand-dark text-white">
      <div className="hero-bg absolute inset-0 -z-30" />
      {vid && !reduce && <video className="absolute inset-0 -z-20 h-full w-full object-cover" src={s.hero_video_url} autoPlay muted loop playsInline preload="metadata" aria-hidden="true" onError={() => setVid(false)} />}
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-black/55 via-brand-dark/60 to-brand-dark/90" />
      {!reduce && [['-left-20 top-10 h-72 w-72 bg-accent/25', 24], ['-right-24 bottom-0 h-96 w-96 bg-green-400/20', -28]].map(([c, d], i) => <motion.div key={i} className={`absolute -z-10 rounded-full blur-3xl ${c}`} animate={{ y: [0, d, 0], x: [0, d / 2, 0] }} transition={{ duration: 9 + i * 3, repeat: Infinity, ease: 'easeInOut' }} />)}
      <div className={`${wrap} py-24 text-center`}>
        <motion.span initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="inline-block rounded-full bg-accent px-3 py-1 text-xs font-semibold">Instant downloads · Secure checkout</motion.span>
        <h1 className="mx-auto mt-6 max-w-4xl text-[clamp(2.4rem,8vw,5rem)] font-bold leading-[1.05]">{words.map((w, i) => <motion.span key={i} className="mr-[0.25em] inline-block" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.08, duration: 0.6 }}>{w}</motion.span>)}</h1>
        <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }} className="mx-auto mt-6 max-w-2xl text-lg text-white/85 sm:text-xl">{s.hero_subtext}</motion.p>
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.85 }} className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/shop" className={`${heroBtn} bg-accent text-white shadow-lg hover:bg-red-600`}>Browse the shop <ArrowRight size={18} /></Link>
          <Link to="/about" className={`${heroBtn} border border-white/50 text-white hover:bg-white/10`}>About us</Link>
        </motion.div>
        <motion.ul initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1 }} className="mt-10 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-white/80">
          {[[Download, 'Instant PDF download'], [ShieldCheck, 'Secure payment'], [Zap, 'Read on any device']].map(([I, t]) => <li key={t} className="flex items-center gap-2"><I size={16} /> {t}</li>)}
        </motion.ul>
      </div>
      <a href="#latest" aria-label="Scroll to products" className="absolute bottom-5 left-1/2 -translate-x-1/2 text-white/80"><motion.span animate={{ y: [0, 8, 0] }} transition={{ repeat: Infinity, duration: 1.6 }} className="block"><ChevronDown /></motion.span></a>
    </section>
  )
}

export function Home() {
  const products = useProducts()
  const tm = useRows('testimonials')
  const fade = (d) => ({ initial: { opacity: 0, y: 20 }, animate: { opacity: 1, y: 0 }, transition: { delay: d, duration: 0.6 } })
  return (
    <>
      <Hero />
      <section className={`${wrap} grid gap-4 pb-16 sm:grid-cols-3`}>
        {[[Download, 'Instant download', 'Get your files the moment you pay.'], [ShieldCheck, 'Secure payment', 'Powered by Flutterwave. We never see your card.'], [Zap, 'Works anywhere', 'Phone, tablet or computer.']].map(([I, t, d]) => (
          <Reveal key={t}><div className="flex gap-4 rounded-2xl border border-black/10 bg-white p-5"><I className="shrink-0 text-brand" /><div><p className="font-semibold">{t}</p><p className="text-sm opacity-70">{d}</p></div></div></Reveal>
        ))}
      </section>
      <section className={`${wrap} pb-16`}>
        <h2 className="mb-6 text-3xl font-bold">Shop by type</h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {(products ? types.filter(([t]) => products.some((p) => p.product_type === t)) : types).map(([t, l]) => <Link key={t} to={`/shop?type=${t}`} className="rounded-2xl bg-brand px-5 py-8 font-serif text-xl text-white transition hover:-translate-y-1 hover:bg-brand-dark">{l}</Link>)}
        </div>
      </section>
      <section id="latest" className={`${wrap} scroll-mt-20`}>
        <div className="mb-6 flex items-end justify-between"><h2 className="text-3xl font-bold">Latest products</h2><Link to="/shop" className="font-medium text-brand">View all</Link></div>
        <Grid list={products && products.slice(0, 6)} />
      </section>
      {tm?.length > 0 && <section className={`${wrap} pt-16`}><h2 className="mb-6 text-3xl font-bold">What readers say</h2><div className="grid gap-4 md:grid-cols-3">{tm.filter((t) => t.is_published !== false).map((t) => <Reveal key={t.id}><figure className="h-full rounded-2xl border border-black/10 bg-white p-6"><blockquote className="opacity-80">“{t.quote}”</blockquote><figcaption className="mt-4 font-semibold">{t.author_name}</figcaption></figure></Reveal>)}</div></section>}
    </>
  )
}

export function Shop() {
  const products = useProducts()
  const [sp, setSp] = useSearchParams()
  const [q, setQ] = useState('')
  const type = sp.get('type') || ''
  const list = products && products.filter((p) => (!type || p.product_type === type) && p.title.toLowerCase().includes(q.toLowerCase()))
  const chip = (on) => `rounded-full border px-4 py-2 text-sm font-medium transition ${on ? 'border-brand bg-brand text-white' : 'border-black/15 bg-white hover:bg-black/5'}`
  return (
    <div className={`${wrap} py-12`}>
      <h1 className="text-4xl font-bold md:text-5xl">Shop</h1>
      <div className="my-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2">
          <button className={chip(!type)} onClick={() => setSp({})}>All</button>
          {(products ? types.filter(([t]) => products.some((p) => p.product_type === t)) : types).map(([t, l]) => <button key={t} className={chip(type === t)} onClick={() => setSp({ type: t })}>{l}</button>)}
        </div>
        <label className="relative md:w-72"><Search size={18} className="absolute left-3 top-3.5 opacity-50" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products" className="w-full rounded-full border border-black/15 bg-white py-3 pl-10 pr-4" /></label>
      </div>
      <Grid list={list} />
    </div>
  )
}

export function Product() {
  const { slug } = useParams()
  const products = useProducts()
  const { add, items } = useCart()
  const { fmt } = useMoney()
  const nav = useNavigate()
  if (!products) return <div className={`${wrap} py-16`}><Skeleton /></div>
  const p = products.find((x) => x.slug === slug)
  if (!p) return <NotFound />
  const inCart = items.some((i) => i.id === p.id)
  return (
    <div className={`${wrap} grid gap-10 py-12 md:grid-cols-2`}>
      <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="aspect-square overflow-hidden rounded-3xl shadow-xl"><Cover p={p} /></motion.div>
      <div className="flex flex-col justify-center gap-5">
        <span className="w-fit rounded-full bg-accent px-3 py-1 text-xs font-semibold uppercase text-white">{p.product_type}</span>
        <h1 className="text-4xl font-bold md:text-5xl">{p.title}</h1>
        {p.subtitle && <p className="text-xl text-brand">{p.subtitle}</p>}
        <p className="text-3xl font-semibold">{fmt(p)}{p.compare_at_price_kobo > p.price_kobo && <span className="ml-3 text-lg line-through opacity-50">{fmt(p, 'compare')}</span>}</p>
        <p className="whitespace-pre-line opacity-75">{p.description}</p>
        <div className="flex flex-wrap gap-3">
          <button className={primary} onClick={() => { if (!inCart) add(p); nav('/checkout') }}>Buy now</button>
          <button className={ghost} onClick={() => add(p)} disabled={inCart}>{inCart ? 'In your cart ✓' : 'Add to cart'}</button>
        </div>
        <p className="flex items-center gap-2 text-sm opacity-70"><ShieldCheck size={16} /> Instant download · Secure payment with Flutterwave</p>
      </div>
    </div>
  )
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
      setErr(j.error || 'Something went wrong.')
    } catch { setErr('Network error. Please try again.') }
    setBusy(false)
  }
  if (!items.length) return <div className={`${wrap} py-24 text-center`}><h1 className="text-3xl font-bold">Your cart is empty</h1><Link to="/shop" className={`${primary} mt-6`}>Browse the shop</Link></div>
  return (
    <div className={`${wrap} grid max-w-4xl gap-8 py-12 md:grid-cols-2`}>
      <form onSubmit={pay} className="space-y-3"><h1 className="mb-3 text-3xl font-bold">Checkout</h1>
        <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email for your download link" className="w-full rounded-xl border border-black/15 bg-white px-4 py-3" />
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name (optional)" className="w-full rounded-xl border border-black/15 bg-white px-4 py-3" />
        {err && <p className="text-sm text-accent" role="alert">{err}</p>}
        <button disabled={busy} className={`${primary} w-full disabled:opacity-60`}>{busy ? 'Please wait…' : total === 0 ? 'Get it free' : `Pay ${fmtTotal(items)}`}</button>
        <p className="flex items-center gap-2 text-sm opacity-70"><ShieldCheck size={16} /> Secure payment by Flutterwave. We never see your card.</p>
      </form>
      <div className="rounded-2xl border border-black/10 bg-white p-6"><h2 className="mb-4 text-xl font-semibold">Order summary</h2>
        {items.map((i) => <div key={i.id} className="flex items-center justify-between border-b border-black/5 py-3"><span>{i.title}</span><span className="flex items-center gap-3">{fmt(i)}<button type="button" onClick={() => remove(i.id)} className="text-sm text-accent">Remove</button></span></div>)}
        <p className="mt-4 flex justify-between text-lg font-semibold"><span>Total</span><span>{fmtTotal(items)}</span></p>
        {note(items) && <p className="mt-2 text-sm opacity-60">{note(items)}</p>}
      </div>
    </div>
  )
}

export function NotFound() {
  return <div className={`${wrap} py-24 text-center`}><h1 className="text-4xl font-bold">Page not found</h1><Link to="/" className={`${primary} mt-6`}>Go home</Link></div>
}
