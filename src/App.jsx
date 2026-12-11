import { lazy, Suspense, Component } from 'react'
import { Routes, Route } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import { CartProvider } from './lib/cart'
import { MoneyProvider } from './lib/money'
import Layout from './Layout'
import { Home, Shop, Product, Checkout, NotFound } from './pages'
// Shop pages load up front. Everything else downloads only when someone opens it.
// The payment return page loads up front too: nothing extra to download right after someone pays.
import { Success, DownloadPage } from './orderpages'
// If a page's file can't load (e.g. the site was updated while the tab was open), reload once to get the new version.
const retry = (load) => () => load().catch((e) => {
  try { if (!sessionStorage.getItem('eds-reloaded')) { sessionStorage.setItem('eds-reloaded', '1'); location.reload(); return new Promise(() => {}) } } catch {}
  throw e
})
const Admin = lazy(retry(() => import('./admin')))
const Reader = lazy(retry(() => import('./reader')))
const Course = lazy(retry(() => import('./course')))
const pick = (load, name) => lazy(retry(() => load().then((m) => ({ default: m[name] }))))
const p2 = () => import('./pages2')
const About = pick(p2, 'About'), Faq = pick(p2, 'Faq'), Contact = pick(p2, 'Contact'), Legal = pick(p2, 'Legal'), Unsubscribe = pick(p2, 'Unsubscribe')
const Library = pick(() => import('./library'), 'Library')
const Wait = () => <div className="grid min-h-screen place-items-center" role="status">Opening…</div>
const Page = () => <div className="min-h-[60vh]" role="status" aria-label="Loading" />
// Never a blank white screen: if something crashes, say so and offer a reload.
class Guard extends Component {
  state = { err: null }
  static getDerivedStateFromError(err) { return { err } }
  componentDidCatch(err) { console.error(err); window.edsReportError?.(err?.message || String(err), err?.stack) }
  render() {
    if (!this.state.err) return this.props.children
    return <div className="mx-auto max-w-md px-6 py-24 text-center"><h1 className="text-2xl font-bold">Something didn't load properly</h1>
      <p className="mt-2 opacity-75">Please reload the page. If you just paid, your order is safe and your download link is on its way to your email.</p>
      <button onClick={() => location.reload()} className="mt-6 inline-flex min-h-12 items-center rounded-full bg-brand px-6 font-semibold text-white">Reload</button></div>
  }
}
const S = ({ children, full }) => <Guard><Suspense fallback={full ? <Wait /> : <Page />}>{children}</Suspense></Guard>
export default function App() {
  return (
    <MotionConfig reducedMotion="user"><MoneyProvider><CartProvider>
      <Routes>
        <Route path="admin/*" element={<S full><Admin /></S>} />
        <Route path="read/:slug" element={<S full><Reader /></S>} />
        <Route path="learn/:slug" element={<S full><Course /></S>} />
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="shop" element={<Shop />} />
          <Route path="shop/:slug" element={<Product />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="order/success" element={<Guard><Success /></Guard>} />
          <Route path="download/:token" element={<Guard><DownloadPage /></Guard>} />
          <Route path="library" element={<S><Library /></S>} />
          <Route path="unsubscribe" element={<S><Unsubscribe /></S>} />
          <Route path="about" element={<S><About /></S>} /><Route path="faq" element={<S><Faq /></S>} /><Route path="contact" element={<S><Contact /></S>} />
          <Route path="privacy" element={<S><Legal kind="privacy" /></S>} /><Route path="terms" element={<S><Legal kind="terms" /></S>} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </CartProvider></MoneyProvider></MotionConfig>
  )
}
