import { db, json, deliveryOf } from './lib.mjs'
export default async (req) => {
  const token = new URL(req.url).searchParams.get('token') || ''
  const sb = db()
  const { data: it } = await sb.from('order_items').select('id,product_id,title_snapshot,download_limit,orders!inner(status)').eq('download_token', token).maybeSingle()
  if (!it || it.orders.status !== 'paid') return json({ error: 'This download link is not valid.' }, 404)
  const how = (await deliveryOf(sb, [it.product_id]))[it.product_id]
  if (how === 'reader' || how === 'course') return json({ reader: true, course: how === 'course', title: it.title_snapshot, error: 'Open it in your library and sign in with the email you used to buy it.' }, 403)
  const { count } = await sb.from('downloads').select('*', { count: 'exact', head: true }).eq('order_item_id', it.id)
  if (count >= it.download_limit) return json({ error: 'Download limit reached. Please contact support.' }, 403)
  const { data: files } = await sb.from('product_files').select('file_path,file_name').eq('product_id', it.product_id).order('sort_order')
  const out = []
  for (const f of files || []) {
    const { data } = await sb.storage.from('product-files').createSignedUrl(f.file_path, 300, { download: f.file_name || true })
    if (data) out.push({ name: f.file_name || 'Download', url: data.signedUrl })
  }
  if (!out.length) return json({ error: 'The file is not available yet.' }, 404)
  await sb.from('downloads').insert({ order_item_id: it.id, ip: req.headers.get('x-forwarded-for') })
  return json({ title: it.title_snapshot, files: out })
}
