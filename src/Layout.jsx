import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ShoppingBag, Menu, X, Trash2, CheckCircle2, ShieldCheck } from 'lucide-react'
import { useCart } from './lib/cart'
import { useMoney } from './lib/money'
import { supabase } from './lib/supabase'
import { Cover, primary, Socials } from './ui'
import { useSite } from './lib/site'

const links0 = [['/', 'Home'], ['/shop', 'Shop'], ['/library', 'My Library'], ['/about', 'About'], ['/faq', 'FAQ'], ['/contact', 'Contact']]

function Header() {
  const { items, setOpen } = useCart()
  const [menu, setMenu] = useState(false)
  const { s } = useSite()
  const cls = ({ isActive }) => `inline-flex min-h-11 items-center border-b-2 text-sm font-semibold transition ${isActive ? 'border-brand text-brand' : 'border-transparent opacity-70 hover:border-black/25 hover:opacity-100'}`
  return (
    <header className="sticky top-0 z-30 border-b border-black/10 bg-cream/85 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
        <Link to="/" className="flex min-h-11 items-center gap-3" aria-label={`${s.site_name}, home`}>
          <img src="/brand/logo.svg" alt="" width="172" height="36" decoding="async" className="h-8 w-auto sm:h-9" />
        </Link>
        <nav aria-label="Main" className="hidden gap-8 md:flex">{links0.map(([to, l]) => <NavLink key={to} to={to} end={to === '/'} className={cls}>{l}</NavLink>)}</nav>
        <div className="flex items-center gap-2">
          <button onClick={() => setOpen(true)} aria-label={`Open cart, ${items.length} ${items.length === 1 ? 'item' : 'items'}`} className="relative rounded-full p-3 hover:bg-black/5">
            <ShoppingBag size={22} />
            {items.length > 0 && <motion.span key={items.length} initial={{ scale: 0.4 }} animate={{ scale: 1 }} className="absolute right-0 top-0 grid h-5 w-5 place-items-center rounded-full bg-accent text-xs font-bold text-white">{items.length}</motion.span>}
          </button>
          <button className="rounded-full p-3 hover:bg-black/5 md:hidden" aria-label={menu ? 'Close menu' : 'Open menu'} aria-expanded={menu} aria-controls="mobile-menu" onClick={() => setMenu(!menu)}>{menu ? <X size={22} /> : <Menu size={22} />}</button>
        </div>
      </div>
      {menu && <nav id="mobile-menu" aria-label="Main" className="flex flex-col gap-1 border-t border-black/10 px-5 py-3 md:hidden">{links0.map(([to, l]) => <NavLink key={to} to={to} end={to === '/'} onClick={() => setMenu(false)} className={({ isActive }) => `flex min-h-12 items-center rounded-lg px-2 text-base font-semibold ${isActive ? 'bg-green-50 text-brand' : 'hover:bg-black/5'}`}>{l}</NavLink>)}</nav>}
    </header>
  )
}

function CartDrawer() {
  const { items, remove, open, setOpen } = useCart()
  const { fmt, fmtTotal } = useMoney()
  const closeRef = useRef(null)
  useEffect(() => {
    if (!open) return
    const back = document.activeElement
    const t = setTimeout(() => closeRef.current?.focus(), 50)
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', onKey)
    return () => { clearTimeout(t); document.removeEventListener('keydown', onKey); back?.focus?.() }
  }, [open])
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="fixed inset-0 z-40 bg-black/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
          <motion.aside role="dialog" aria-modal="true" aria-labelledby="cart-h" className="fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col bg-white pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] shadow-2xl" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'tween', duration: 0.3 }}>
            <div className="flex items-center justify-between border-b border-black/10 p-5">
              <h2 id="cart-h" className="text-2xl font-semibold">Your cart</h2>
              <button ref={closeRef} onClick={() => setOpen(false)} aria-label="Close cart" className="grid h-11 w-11 place-items-center rounded-full hover:bg-black/5"><X /></button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {!items.length && <div className="py-10 text-center"><p className="opacity-70">Your cart is empty.</p><Link to="/shop" onClick={() => setOpen(false)} className={`${primary} mt-5`}>Browse the shop</Link></div>}
              {items.map((i) => (
                <div key={i.id} className="flex items-center gap-4">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg"><Cover p={i} sizes="64px" /></div>
                  <div className="flex-1"><p className="font-medium leading-tight">{i.title}</p><p className="opacity-80">{fmt(i)}</p></div>
                  <button onClick={() => remove(i.id)} aria-label={`Remove ${i.title}`} className="grid h-11 w-11 place-items-center rounded-full text-accent hover:bg-red-50"><Trash2 size={18} /></button>
                </div>
              ))}
            </div>
            {items.length > 0 && (
              <div className="space-y-3 border-t border-black/10 p-5">
                <div className="flex justify-between text-lg font-semibold"><span>Total</span><span>{fmtTotal(items)}</span></div>
                <Link to="/checkout" onClick={() => setOpen(false)} className={`${primary} w-full`}>Go to checkout</Link>
                <button onClick={() => setOpen(false)} className="w-full py-2 text-sm font-medium text-brand underline-offset-4 hover:underline">Keep browsing</button>
                <p className="flex items-center justify-center gap-2 text-xs opacity-70"><ShieldCheck size={14} aria-hidden="true" /> Secure payment by Flutterwave · Instant download</p>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}

export function Newsletter() {
  const [e, setE] = useState(''), [s, setS] = useState(''), [busy, setBusy] = useState(false)
  async function go(ev) {
    ev.preventDefault(); setBusy(true)
    const r = await fetch('/api/subscribe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: e }) }).then((x) => x.json()).catch(() => null)
    if (r?.ok) setS(r.already ? "You're already on the list. Thank you!" : "You're on the list. Check your inbox for a welcome note.")
    else if (r?.error) setS(r.error)
    else if (supabase) { // fallback if the API is unreachable
      const { error } = await supabase.from('newsletter_subscribers').insert({ email: e.trim().toLowerCase() })
      setS(error && error.code !== '23505' ? 'Sorry, that did not go through. Please try again.' : "You're on the list. Thank you!")
    }
    setE(''); setBusy(false)
  }
  return (
    <div className="mt-4">
      <form onSubmit={go} className="flex gap-2">
        <label className="min-w-0 flex-1"><span className="sr-only">Your email address</span><input required type="email" autoComplete="email" inputMode="email" value={e} onChange={(x) => setE(x.target.value)} placeholder="you@example.com" className="min-h-12 w-full rounded-lg border border-white/30 bg-white/10 px-4 py-3 text-white placeholder:text-white/60" /></label>
        <button disabled={busy} className="min-h-12 rounded-lg bg-accent px-5 font-semibold text-white active:scale-95 disabled:opacity-70">Subscribe</button>
      </form>
      <p className="mt-2 min-h-5 text-sm text-white/85" role="status" aria-live="polite">{s && <span className="inline-flex items-center gap-1.5"><CheckCircle2 size={16} aria-hidden="true" />{s}</span>}</p>
    </div>
  )
}

function Toast() {
  const { toast, setToast, setOpen } = useCart()
  const { pathname } = useLocation()
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 4500); return () => clearTimeout(t) }, [toast])
  const show = toast && pathname !== '/checkout'
  return (
    <div className={`pointer-events-none fixed inset-x-0 z-40 flex justify-center px-4 ${pathname.startsWith('/shop/') ? 'bottom-24 md:bottom-4' : 'bottom-4'}`} role="status" aria-live="polite">
      <AnimatePresence>
        {show && (
          <motion.div key={toast.at} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }} className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl bg-ink p-3 pl-4 text-white shadow-2xl">
            <CheckCircle2 className="shrink-0 text-green-300" aria-hidden="true" />
            <p className="min-w-0 flex-1 text-sm"><span className="font-semibold">Added to cart.</span> <span className="opacity-80">Keep browsing or view your cart.</span></p>
            <button onClick={() => { setToast(null); setOpen(true) }} className="min-h-11 shrink-0 rounded-full bg-white px-4 text-sm font-semibold text-ink">View cart</button>
            <button onClick={() => setToast(null)} aria-label="Dismiss" className="grid h-11 w-9 shrink-0 place-items-center opacity-70 hover:opacity-100"><X size={18} /></button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function Footer() {
  const { s, links } = useSite()
  return (
    <footer className="mt-24 bg-brand-dark text-white">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-5 py-14 md:grid-cols-3">
        <div><img src="/brand/logo-dark.svg" alt={s.site_name} width="230" height="48" loading="lazy" decoding="async" className="h-11 w-auto" /><p className="mt-3 max-w-xs text-white/80">{s.tagline}</p><div className="mt-5"><Socials links={links} /></div></div>
        <div><h2 className="font-sans text-sm font-semibold uppercase tracking-wider">Quick links</h2><nav aria-label="Footer" className="mt-3 flex flex-col text-white/85">{[...links0, ['/privacy', 'Privacy Policy'], ['/terms', 'Terms & Conditions']].map(([to, l]) => <Link key={to} to={to} className="flex min-h-11 w-fit items-center underline-offset-4 hover:text-white hover:underline">{l}</Link>)}</nav></div>
        <div><h2 className="font-sans text-sm font-semibold uppercase tracking-wider">Stay in touch</h2><p className="mt-3 text-white/80">New releases and discounts, straight to your inbox.</p><Newsletter /></div>
      </div>
      <div className="border-t border-white/10 px-5 py-5 text-center text-sm text-white/75"><p>© {new Date().getFullYear()} {s.site_name}. Secure payments by Flutterwave.</p><p className="mt-1 text-white/60">Powered by <span className="font-semibold text-white/85">DevLaunch</span></p></div>
    </footer>
  )
}

export default function Layout() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return <><a href="#main" className="skip-link">Skip to content</a><Header /><main id="main" tabIndex={-1} className="outline-none"><Outlet /></main><Footer /><CartDrawer /><Toast /></>
}
