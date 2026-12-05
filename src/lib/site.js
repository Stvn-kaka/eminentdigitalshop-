import { useEffect, useState } from 'react'
import { supabase } from './supabase'
const fallback = { site_name: 'Eminent Digital Shop', tagline: 'Books, templates, guides and courses. Instant downloads, secure payment.', about: '', hero_headline: 'Digital products that move you forward.', hero_subtext: 'Books, templates, guides and courses. Pay once, download instantly, keep forever.', hero_video_url: '/hero.mp4', contact_email: '', contact_phone: '', privacy: '', terms: '' }
let cache
export const refreshSite = () => { cache = undefined }
export function useSite() {
  const [d, setD] = useState(cache)
  useEffect(() => {
    if (cache || !supabase) return
    Promise.all([supabase.from('site_settings').select('*').eq('id', 1).maybeSingle(), supabase.from('social_links').select('*').eq('is_active', true)]).then(([a, b]) => {
      cache = { s: { ...fallback, ...Object.fromEntries(Object.entries(a.data || {}).filter(([, v]) => v)) }, links: (b.data || []).filter((l) => l.url) }
      setD(cache)
    })
  }, [])
  return d || { s: fallback, links: [] }
}
export function useRows(table) {
  const [r, setR] = useState(null)
  useEffect(() => { if (!supabase) { setR([]); return } supabase.from(table).select('*').order('sort_order').then(({ data }) => setR(data || [])) }, [table])
  return r
}
