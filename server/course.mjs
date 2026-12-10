import { createHash } from 'node:crypto'
import { db, json } from './lib.mjs'
import { videoSource } from '../src/lib/video.js'
// Course lessons for the player. Buyers (signed in with the email they paid with) get every lesson's video.
// Everyone else only gets the free preview lessons; the rest come back locked, without any link.
// Bunny links are signed and expire after 6 hours when BUNNY_TOKEN_KEY is set (Bunny "token authentication").
const sign = (src) => {
  const key = process.env.BUNNY_TOKEN_KEY
  if (!src || src.host !== 'bunny' || !key) return src
  const expires = Math.floor(Date.now() / 1000) + 6 * 3600
  const token = createHash('sha256').update(key + src.id + expires).digest('hex')
  return { ...src, url: `${src.url}&token=${token}&expires=${expires}` }
}
export default async (req) => {
  const slug = new URL(req.url).searchParams.get('slug') || ''
  const sb = db()
  const { data: p } = await sb.from('products').select('id,title,slug,subtitle,cover_image_url,product_type,status').eq('slug', slug).maybeSingle()
  if (!p || p.status !== 'published') return json({ error: 'Course not found.' }, 404)
  let owner = false, signedIn = false
  const a = req.headers.get('authorization') || ''
  if (a.startsWith('Bearer ')) {
    const { data: u } = await sb.auth.getUser(a.slice(7))
    const email = u?.user?.email?.toLowerCase()
    if (email) {
      signedIn = true
      const { data: owned } = await sb.from('order_items').select('id,orders!inner(status,email)').eq('product_id', p.id).eq('orders.status', 'paid').eq('orders.email', email).limit(1)
      owner = !!owned?.length
    }
  }
  const { data: rows } = await sb.from('course_lessons').select('id,module,title,video_url,duration_min,notes,is_preview,sort_order').eq('product_id', p.id).order('sort_order').order('created_at')
  const lessons = (rows || []).map((l) => {
    const open = owner || l.is_preview
    return { id: l.id, module: l.module, title: l.title, duration_min: l.duration_min, is_preview: l.is_preview, locked: !open, notes: open ? l.notes : null, src: open ? sign(videoSource(l.video_url)) : null }
  })
  return json({ product: { id: p.id, title: p.title, slug: p.slug, subtitle: p.subtitle, cover_image_url: p.cover_image_url, product_type: p.product_type }, owner, signedIn, lessons })
}
