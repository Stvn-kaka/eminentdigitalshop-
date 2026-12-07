import { createContext, useContext, useEffect, useState } from 'react'
const Ctx = createContext()
export const useCart = () => useContext(Ctx)
export function CartProvider({ children }) {
  const [items, setItems] = useState(() => { try { return JSON.parse(localStorage.getItem('cart') || '[]') } catch { return [] } })
  const [open, setOpen] = useState(false)
  const [toast, setToast] = useState(null) // { title, at } after an add, so shoppers can keep browsing
  useEffect(() => { try { localStorage.setItem('cart', JSON.stringify(items)) } catch {} }, [items])
  // digital products: one copy each, so no quantity
  const add = (p) => { setItems((i) => (i.some((x) => x.id === p.id) ? i : [...i, { id: p.id, slug: p.slug, title: p.title, product_type: p.product_type, price_kobo: p.price_kobo, price_usd_cents: p.price_usd_cents ?? null, cover_image_url: p.cover_image_url }])); setToast({ title: p.title, at: Date.now() }) }
  const remove = (id) => setItems((i) => i.filter((x) => x.id !== id))
  const clear = () => setItems([])
  const total = items.reduce((s, x) => s + x.price_kobo, 0)
  return <Ctx.Provider value={{ items, add, remove, clear, total, open, setOpen, toast, setToast }}>{children}</Ctx.Provider>
}
