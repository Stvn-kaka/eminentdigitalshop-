import { motion } from 'framer-motion'
const tone = { ebook: 'from-emerald-800 to-green-950', template: 'from-red-700 to-rose-950', guide: 'from-amber-600 to-orange-900', course: 'from-slate-700 to-slate-950' }
// Built-in covers in /public/covers have small WebP copies (-800 / -1600). Use them when they exist.
const SIZES = '(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw'
export function Cover({ p, sizes = SIZES, eager = false }) {
  const u = p.cover_image_url
  if (u) {
    const img = { alt: p.title, loading: eager ? 'eager' : 'lazy', decoding: 'async', fetchPriority: eager ? 'high' : 'auto', className: 'object-cover w-full h-full' }
    const m = /^\/covers\/(.+)\.jpg$/.exec(u)
    if (!m) return <img src={u} {...img} />
    return (
      <picture>
        <source type="image/webp" srcSet={`/covers/${m[1]}-800.webp 800w, /covers/${m[1]}-1600.webp 1600w`} sizes={sizes} />
        <img src={u} width="1600" height="1200" {...img} />
      </picture>
    )
  }
  return (
    <div className={`bg-gradient-to-br ${tone[p.product_type] || tone.ebook} text-white p-5 flex flex-col justify-between w-full h-full`}>
      <span className="text-xs uppercase tracking-widest opacity-80">{p.product_type}</span>
      <span className="font-serif text-xl leading-tight">{p.title}</span>
    </div>
  )
}
export const Reveal = ({ children, delay = 0 }) => (
  <motion.div initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.5, delay }}>{children}</motion.div>
)
const btn = 'inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 font-semibold transition active:scale-95'
export const primary = `${btn} bg-brand text-white hover:bg-brand-dark`
export const ghost = `${btn} border border-black/15 bg-white hover:bg-black/5`
const P = {
  facebook: <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />,
  instagram: <><rect x="2" y="2" width="20" height="20" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r=".6" /></>,
  x: <path d="M4 4l16 16M20 4L4 20" />,
  linkedin: <><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z" /><rect x="2" y="9" width="4" height="12" /><circle cx="4" cy="4" r="2" /></>,
  tiktok: <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />,
  youtube: <><path d="M2.5 17a24.1 24.1 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.6 49.6 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.1 24.1 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.5 49.5 0 0 1-16.2 0A2 2 0 0 1 2.5 17" /><path d="m10 15 5-3-5-3z" /></>,
}
export const Socials = ({ links }) => (
  <div className="flex flex-wrap gap-3">
    {links.map((l) => (
      <a key={l.platform} href={l.url} target="_blank" rel="noreferrer" aria-label={l.platform} className="grid h-11 w-11 place-items-center rounded-full border border-white/25 text-white transition hover:bg-white/15">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{P[l.platform]}</svg>
      </a>
    ))}
  </div>
)
