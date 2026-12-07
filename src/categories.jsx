import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, BookOpen, LayoutTemplate, Compass, GraduationCap } from 'lucide-react'

// Each type gets its own layered background in brand colours (dark enough for white text to pass WCAG AA).
const CATS = [
  { type: 'ebook', name: 'Books', one: 'book', many: 'books', Icon: BookOpen, desc: 'Practical reads on money, mindset and growth.', bg: 'linear-gradient(140deg,#0b4d0b 0%,#063a06 55%,#042a04 100%)', glow: 'rgba(74,222,128,.35)' },
  { type: 'template', name: 'Templates', one: 'template', many: 'templates', Icon: LayoutTemplate, desc: 'Ready-made tools you can fill in and use today.', bg: 'linear-gradient(140deg,#a3202b 0%,#7a1520 55%,#4a0d14 100%)', glow: 'rgba(253,164,175,.35)' },
  { type: 'guide', name: 'Guides', one: 'guide', many: 'guides', Icon: Compass, desc: 'Short, step-by-step how-tos for real life.', bg: 'linear-gradient(140deg,#14532d 0%,#0f3d2e 50%,#7a1520 130%)', glow: 'rgba(252,211,77,.3)' },
  { type: 'course', name: 'Courses', one: 'course', many: 'courses', Icon: GraduationCap, desc: 'Learn a new skill at your own pace.', bg: 'linear-gradient(140deg,#1f2937 0%,#10200f 60%,#063a06 100%)', glow: 'rgba(134,239,172,.3)' },
]

// Soft dotted pattern plus a large faint "illustration" of the category icon.
const Pattern = ({ id }) => (
  <svg className="absolute inset-0 h-full w-full opacity-[.14]" aria-hidden="true">
    <defs><pattern id={`dots-${id}`} width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.4" fill="#fff" /></pattern></defs>
    <rect width="100%" height="100%" fill={`url(#dots-${id})`} />
  </svg>
)

function Words({ text, className }) {
  const reduce = useReducedMotion()
  if (reduce) return <span className={className}>{text}</span>
  return (
    <span className={className} aria-label={text}>
      {text.split(' ').map((w, i) => (
        <motion.span key={i} aria-hidden="true" className="mr-[0.25em] inline-block" initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ delay: 0.08 * i, duration: 0.45, ease: 'easeOut' }}>{w}</motion.span>
      ))}
    </span>
  )
}

function CategoryCard({ c, count, loading }) {
  const soon = !loading && count === 0
  const label = loading ? '' : soon ? 'Coming soon' : `${count} ${count === 1 ? c.one : c.many}`
  const { Icon } = c
  return (
    <Link
      to={`/shop?type=${c.type}`}
      aria-label={`${c.name}: ${label || 'browse'}`}
      className={`cat-card group relative isolate flex min-h-[200px] flex-col justify-end overflow-hidden rounded-3xl p-5 text-white shadow-md transition duration-300 ease-out hover:-translate-y-1.5 hover:shadow-2xl focus-visible:-translate-y-1.5 active:scale-[0.98] sm:min-h-[250px] sm:p-6 ${soon ? 'saturate-[.55]' : ''}`}
    >
      <div className="cat-bg absolute inset-0 -z-20 transition-transform duration-[1400ms] ease-out group-hover:scale-110 group-focus-visible:scale-110" style={{ background: c.bg }}>
        <div className="absolute -right-10 -top-10 h-44 w-44 rounded-full blur-2xl" style={{ background: c.glow }} />
        <Pattern id={c.type} />
        <Icon className="absolute -bottom-6 -right-6 h-40 w-40 text-white opacity-[.09] sm:h-48 sm:w-48" strokeWidth={1.2} aria-hidden="true" />
      </div>
      {/* bottom shade keeps the text readable whatever the background */}
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/45 via-black/10 to-transparent" />
      <span className="cat-shine pointer-events-none absolute inset-y-0 -left-1/2 -z-10 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent" aria-hidden="true" />

      <span className="mb-auto grid h-12 w-12 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/25 backdrop-blur-sm" aria-hidden="true"><Icon size={24} /></span>
      <span className="mt-6 block font-serif text-2xl font-bold leading-tight sm:text-3xl"><Words text={c.name} /></span>
      <span className="mt-1 block text-sm leading-snug text-white/90 sm:text-base">{c.desc}</span>
      <span className="mt-4 flex items-center justify-between gap-2">
        <span className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ${soon ? 'bg-white/20' : 'bg-white text-ink'}`}>{loading ? <span className="inline-block h-3 w-14 animate-pulse rounded bg-black/10 align-middle" /> : label}</span>
        <span className="cat-arrow hidden h-9 w-9 shrink-0 place-items-center sm:grid rounded-full bg-white text-ink transition duration-300 ease-out" aria-hidden="true"><ArrowRight size={18} /></span>
      </span>
    </Link>
  )
}

export function CategoryCards({ products }) {
  const counts = Object.fromEntries(CATS.map((c) => [c.type, (products || []).filter((p) => p.product_type === c.type).length]))
  // Types with products first, so the shop's real range leads.
  const list = products ? [...CATS].sort((a, b) => (counts[b.type] > 0) - (counts[a.type] > 0)) : CATS
  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {list.map((c) => <li key={c.type} className="flex"><div className="w-full"><CategoryCard c={c} count={counts[c.type]} loading={!products} /></div></li>)}
    </ul>
  )
}
