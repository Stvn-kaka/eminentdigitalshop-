import { useEffect, useState } from 'react'
import { supabase } from './supabase'
export const naira = (k) => (k === 0 ? 'Free' : '₦' + (k / 100).toLocaleString('en-NG'))
const demo = [
  ['the-late-bloomer', 'The Late Bloomer', 'ebook', 920000, 1200000],
  ['business-plan-template', 'Business Plan Template', 'template', 450000],
  ['content-calendar-template', '90-Day Content Calendar', 'template', 350000],
  ['budgeting-guide', 'Budgeting Made Simple', 'guide', 0],
  ['freelancing-guide', 'Start Freelancing Guide', 'guide', 600000],
  ['web-design-course', 'Web Design for Beginners', 'course', 2500000],
].map(([slug, title, product_type, price_kobo, compare_at_price_kobo]) => ({
  id: slug, slug, title, product_type, price_kobo, compare_at_price_kobo,
  description: `A practical, easy-to-follow ${product_type}. Placeholder text: edit it from the admin dashboard.`,
}))
export async function fetchProducts() {
  if (!supabase) return demo
  const { data, error } = await supabase.from('products').select('*').eq('status', 'published').order('created_at', { ascending: false })
  return error ? [] : data
}
export function useProducts() {
  const [p, setP] = useState(null)
  useEffect(() => { fetchProducts().then(setP) }, [])
  return p
}
