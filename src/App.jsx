import { Routes, Route } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import { CartProvider } from './lib/cart'
import { MoneyProvider } from './lib/money'
import Layout from './Layout'
import Admin from './admin'
import { Home, Shop, Product, Checkout, NotFound } from './pages'
import { About, Faq, Contact, Legal } from './pages2'
import { Success, DownloadPage } from './orderpages'
export default function App() {
  return (
    <MotionConfig reducedMotion="user"><MoneyProvider><CartProvider>
      <Routes>
        <Route path="admin/*" element={<Admin />} />
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="shop" element={<Shop />} />
          <Route path="shop/:slug" element={<Product />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="order/success" element={<Success />} />
          <Route path="download/:token" element={<DownloadPage />} />
          <Route path="about" element={<About />} /><Route path="faq" element={<Faq />} /><Route path="contact" element={<Contact />} />
          <Route path="privacy" element={<Legal kind="privacy" />} /><Route path="terms" element={<Legal kind="terms" />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </CartProvider></MoneyProvider></MotionConfig>
  )
}
