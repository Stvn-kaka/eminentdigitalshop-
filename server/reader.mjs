import { db, json } from './lib.mjs'
// Gives a signed-in buyer a short-lived link to read a product online.
// Checks: valid login, a paid order under the same (verified) email, and that the product is readable online.
export default async (req) => {
  const auth = req.headers.get('authorization') || ''
  const jwt = auth.startsWith('Bearer ') ? auth.slice(7) : ''
  const slug = new URL(req.url).searchParams.get('slug') || ''
  if (!jwt || !slug) return json({ error: 'Please sign in to read.' }, 401)
  const sb = db()
  const { data: u, error: ue } = await sb.auth.getUser(jwt)
  const email = u?.user?.email?.toLowerCase()
  if (ue || !email) return json({ error: 'Your sign-in has expired. Please sign in again.' }, 401)
  const { data: p } = await sb.from('products').select('id,title,delivery').eq('slug', slug).maybeSingle()
  if (!p) return json({ error: 'Book not found.' }, 404)
  if ((p.delivery || 'download') === 'download') return json({ error: 'This product is a download. Find it in your library or your order email.' }, 400)
  const { data: owned } = await sb.from('order_items').select('id,orders!inner(status,email)').eq('product_id', p.id).eq('orders.status', 'paid').eq('orders.email', email).limit(1)
  if (!owned?.length) return json({ error: "We couldn't find a purchase of this book for your email." }, 403)
  const { data: files } = await sb.from('product_files').select('file_path,file_name').eq('product_id', p.id).order('sort_order')
  // Only PDFs can be read online (bundles have several).
  const pdfs = (files || []).filter((x) => /\.pdf$/i.test(x.file_path || '') || /\.pdf$/i.test(x.file_name || ''))
  if (!pdfs.length) return json({ error: 'This book is not ready to read yet. Please contact us.' }, 404)
  const i = Math.min(Math.max(0, Number(new URL(req.url).searchParams.get('file')) || 0), pdfs.length - 1)
  const { data: s } = await sb.storage.from('product-files').createSignedUrl(pdfs[i].file_path, 600)
  if (!s?.signedUrl) return json({ error: 'Could not open the book. Please try again.' }, 500)
  return json({ title: p.title, url: s.signedUrl, product_id: p.id, file: i, files: pdfs.map((f) => (f.file_name || '').replace(/\.pdf$/i, '')) })
}
