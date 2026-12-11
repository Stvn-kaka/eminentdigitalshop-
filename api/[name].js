// One server function for every /api/<name> route (Vercel's free plan allows 12 functions; this keeps it at 1).
// Each handler lives in /server and only loads when its route is called.
import { wrap } from './_adapt.js'
const routes = {
  log: () => import('../server/log.mjs'),
  admin: () => import('../server/admin.mjs'),
  broadcast: () => import('../server/broadcast.mjs'),
  checkout: () => import('../server/checkout.mjs'),
  course: () => import('../server/course.mjs'),
  download: () => import('../server/download.mjs'),
  geo: () => import('../server/geo.mjs'),
  reader: () => import('../server/reader.mjs'),
  reconcile: () => import('../server/reconcile.mjs'),
  signin: () => import('../server/signin.mjs'),
  subscribe: () => import('../server/subscribe.mjs'),
  unsubscribe: () => import('../server/unsubscribe.mjs'),
  verify: () => import('../server/verify.mjs'),
  webhook: () => import('../server/webhook.mjs'),
}
export default async function handler(req, res) {
  const name = String(req.query?.name || new URL(req.url, 'http://x').pathname.split('/')[2] || '')
  const load = Object.hasOwn(routes, name) && routes[name]
  if (!load) { res.statusCode = 404; res.setHeader('content-type', 'application/json'); res.end('{"error":"Not found"}'); return }
  const h = (await load()).default
  return wrap(h)(req, res)
}
