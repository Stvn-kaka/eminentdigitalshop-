import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ShoppingBag, Menu, X, Trash2 } from 'lucide-react'
import { useCart } from './lib/cart'
import { useMoney } from './lib/money'
import { supabase } from './lib/supabase'
import { Cover, primary, Socials } from './ui'
import { useSite } from './lib/site'

const links0 = [['/', 'Home'], ['/shop', 'Shop'], ['/about', 'About'], ['/faq', 'FAQ'], ['/contact', 'Contact']]

function Header() {
  const { items, setOpen } = useCart()
  const [menu, setMenu] = useState(false)
  const { s } = useSite()
  const cls = ({ isActive }) => `border-b-2 pb-1 text-sm font-semibold transition ${isActive ? 'border-brand text-brand' : 'border-transparent opacity-70 hover:border-black/25 hover:opacity-100'}`
  return (
    <header className="sticky top-0 z-30 border-b border-black/10 bg-cream/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
        <Link to="/" className="flex items-center gap-3">
          <img src="/logo.jpg" alt="" className="h-11 w-11 rounded-full" />
          <span className="hidden font-serif text-xl font-semibold sm:inline">{s.site_name}</span>
        </Link>
        <nav className="hidden gap-8 md:flex">{links0.map(([to, l]) => <NavLink key={to} to={to} end={to === '/'} className={cls}>{l}</NavLink>)}</nav>
        <div className="flex items-center gap-2">
          <button onClick={() => setOpen(true)} aria-label="Open cart" className="relative rounded-full p-3 hover:bg-black/5">
            <ShoppingBag size={22} />
            {items.length > 0 && <motion.span key={items.length} initial={{ scale: 0.4 }} animate={{ scale: 1 }} className="absolute right-0 top-0 grid h-5 w-5 place-items-center rounded-full bg-accent text-xs font-bold text-white">{items.length}</motion.span>}
          </button>
          <button className="rounded-full p-3 hover:bg-black/5 md:hidden" aria-label="Menu" onClick={() => setMenu(!menu)}>{menu ? <X size={22} /> : <Menu size={22} />}</button>
        </div>
      </div>
      {menu && <nav className="flex flex-col gap-4 border-t border-black/10 px-5 py-4 md:hidden">{links0.map(([to, l]) => <NavLink key={to} to={to} end={to === '/'} onClick={() => setMenu(false)} className={cls}>{l}</NavLink>)}</nav>}
    </header>
  )
}

function CartDrawer() {
  const { items, remove, open, setOpen } = useCart()
  const { fmt, fmtTotal } = useMoney()
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="fixed inset-0 z-40 bg-black/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
          <motion.aside className="fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col bg-white shadow-2xl" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'tween', duration: 0.3 }}>
            <div className="flex items-center justify-between border-b border-black/10 p-5">
              <h2 className="text-2xl font-semibold">Your cart</h2>
              <button onClick={() => setOpen(false)} aria-label="Close cart" className="rounded-full p-2 hover:bg-black/5"><X /></button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {!items.length && <p className="py-10 text-center opacity-60">Your cart is empty.</p>}
              {items.map((i) => (
                <div key={i.id} className="flex items-center gap-4">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg"><Cover p={i} /></div>
                  <div className="flex-1"><p className="font-medium leading-tight">{i.title}</p><p className="text-sm opacity-70">{fmt(i)}</p></div>
                  <button onClick={() => remove(i.id)} aria-label="Remove" className="rounded-full p-2 text-accent hover:bg-red-50"><Trash2 size={18} /></button>
                </div>
              ))}
            </div>
            {items.length > 0 && (
              <div className="space-y-3 border-t border-black/10 p-5">
                <div className="flex justify-between text-lg font-semibold"><span>Total</span><span>{fmtTotal(items)}</span></div>
                <Link to="/checkout" onClick={() => setOpen(false)} className={`${primary} w-full`}>Checkout</Link>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}

export function Newsletter() {
  const [e, setE] = useState(''), [s, setS] = useState('')
  async function go(ev) {
    ev.preventDefault()
    if (supabase) {
      const { error } = await supabase.from('newsletter_subscribers').insert({ email: e })
      setS(error && error.code !== '23505' ? 'Something went wrong, try again.' : "You're subscribed ✓")
    } else setS("You're subscribed ✓")
    setE('')
  }
  return (
    <form onSubmit={go} className="mt-4 flex gap-2">
      <input required type="email" value={e} onChange={(x) => setE(x.target.value)} placeholder="you@example.com" className="min-w-0 flex-1 rounded-lg border border-white/20 bg-white/10 px-4 py-3 text-white placeholder:text-white/50" />
      <button className="rounded-lg bg-accent px-5 font-semibold text-white active:scale-95">Subscribe</button>
      {s && <span className="sr-only" role="status">{s}</span>}
    </form>
  )
}

function Footer() {
  const { s, links } = useSite()
  return (
    <footer className="mt-24 bg-brand-dark text-white">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-5 py-14 md:grid-cols-3">
        <div><h3 className="text-2xl font-semibold">{s.site_name}</h3><p className="mt-3 max-w-xs text-white/70">{s.tagline}</p><div className="mt-5"><Socials links={links} /></div></div>
        <div><h4 className="text-sm font-semibold uppercase tracking-wider">Quick links</h4><div className="mt-4 flex flex-col gap-3 text-white/80">{links0.map(([to, l]) => <Link key={to} to={to} className="w-fit underline-offset-4 hover:text-white hover:underline">{l}</Link>)}<Link to="/privacy">Privacy Policy</Link><Link to="/terms">Terms &amp; Conditions</Link></div></div>
        <div><h4 className="text-sm font-semibold uppercase tracking-wider">Stay in touch</h4><p className="mt-3 text-white/70">New releases and discounts, straight to your inbox.</p><Newsletter /></div>
      </div>
      <p className="border-t border-white/10 py-5 text-center text-sm text-white/60">© {new Date().getFullYear()} {s.site_name}. Secure payments by Flutterwave.</p>
    </footer>
  )
}

export default function Layout() {
  const { pathname } = useLocation()
  useEffect(() => window.scrollTo(0, 0), [pathname])
  return <><Header /><main><Outlet /></main><Footer /><CartDrawer /></>
}
