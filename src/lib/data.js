import { useEffect, useState } from 'react'
import { supabase } from './supabase'
export const naira = (k) => (k === 0 ? 'Free' : '₦' + (k / 100).toLocaleString('en-NG'))
const ago = (days) => new Date(Date.now() - days * 864e5).toISOString()
const demo = [
  ['the-late-bloomer', 'The Late Bloomer', 'ebook', 920000, 1200000, true, 40],
  ['business-plan-template', 'Business Plan Template', 'template', 450000, null, false, 3],
  ['content-calendar-template', '90-Day Content Calendar', 'template', 350000, null, false, 10],
  ['budgeting-guide', 'Budgeting Made Simple', 'guide', 0, null, false, 2],
  ['freelancing-guide', 'Start Freelancing Guide', 'guide', 600000, null, false, 60],
  ['web-design-course', 'Web Design for Beginners', 'course', 2500000, null, false, 90],
].map(([slug, title, product_type, price_kobo, compare_at_price_kobo, is_featured, age]) => ({
  id: slug, slug, title, product_type, price_kobo, compare_at_price_kobo, is_featured, created_at: ago(age),
  description: `A practical, easy-to-follow ${product_type}. Placeholder text: edit it from the admin dashboard.`,
}))

// One shared request per page load, so several sections don't fetch the same list twice.
let productsReq
export function fetchProducts() {
  if (!supabase) return Promise.resolve(demo)
  productsReq ??= supabase.from('products').select('*').eq('status', 'published').order('created_at', { ascending: false })
    .then(({ data, error }) => { if (error) { productsReq = undefined; return [] } return data })
  return productsReq
}
export function useProducts() {
  const [p, setP] = useState(null)
  useEffect(() => { let on = true; fetchProducts().then((d) => on && setP(d)); return () => { on = false } }, [])
  return p
}

// Real paid sales per product, from the product_sales() database function.
// Returns {} when there are no sales yet or the function is not installed, so nothing fake is ever shown.
let salesReq
export function fetchSales() {
  if (!supabase) return Promise.resolve({})
  salesReq ??= supabase.rpc('product_sales').then(({ data, error }) => (error || !data ? {} : Object.fromEntries(data.map((r) => [r.product_id, Number(r.sales_count) || 0]))))
  return salesReq
}
export function useSales() {
  const [s, setS] = useState(null)
  useEffect(() => { let on = true; fetchSales().then((d) => on && setS(d)); return () => { on = false } }, [])
  return s
}

export const NEW_DAYS = 30
export const isNew = (p) => !!p.created_at && Date.now() - new Date(p.created_at).getTime() < NEW_DAYS * 864e5
export const savePct = (p) => (p.compare_at_price_kobo > p.price_kobo && p.price_kobo > 0 ? Math.round((1 - p.price_kobo / p.compare_at_price_kobo) * 100) : 0)
// Best sellers first (by real sales), then newest.
export const byBest = (sales) => (a, b) => (sales?.[b.id] || 0) - (sales?.[a.id] || 0) || new Date(b.created_at || 0) - new Date(a.created_at || 0)
export const sorters = {
  new: (a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0),
  low: (a, b) => a.price_kobo - b.price_kobo,
  high: (a, b) => b.price_kobo - a.price_kobo,
}
