import { lazy, Suspense } from 'react'
import { Routes, Route } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import { CartProvider } from './lib/cart'
import { MoneyProvider } from './lib/money'
import Layout from './Layout'
import { Home, Shop, Product, Checkout, NotFound } from './pages'
// Shop pages load up front. Everything else downloads only when someone opens it.
const Admin = lazy(() => import('./admin'))
const Reader = lazy(() => import('./reader'))
const pick = (load, name) => lazy(() => load().then((m) => ({ default: m[name] })))
const p2 = () => import('./pages2'), op = () => import('./orderpages')
const About = pick(p2, 'About'), Faq = pick(p2, 'Faq'), Contact = pick(p2, 'Contact'), Legal = pick(p2, 'Legal'), Unsubscribe = pick(p2, 'Unsubscribe')
const Success = pick(op, 'Success'), DownloadPage = pick(op, 'DownloadPage')
const Library = pick(() => import('./library'), 'Library')
const Wait = () => <div className="grid min-h-screen place-items-center" role="status">Opening…</div>
const Page = () => <div className="min-h-[60vh]" role="status" aria-label="Loading" />
const S = ({ children, full }) => <Suspense fallback={full ? <Wait /> : <Page />}>{children}</Suspense>
export default function App() {
  return (
    <MotionConfig reducedMotion="user"><MoneyProvider><CartProvider>
      <Routes>
        <Route path="admin/*" element={<S full><Admin /></S>} />
        <Route path="read/:slug" element={<S full><Reader /></S>} />
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="shop" element={<Shop />} />
          <Route path="shop/:slug" element={<Product />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="order/success" element={<S><Success /></S>} />
          <Route path="download/:token" element={<S><DownloadPage /></S>} />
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
