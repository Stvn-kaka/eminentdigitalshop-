import { json, logEvent } from './lib.mjs'
// Errors from customers' browsers (a page crashed, a button threw). Shown on the admin's System page.
// Noise is dropped: bad-connection errors, browser extensions, known harmless browser warnings.
const NOISE = /ResizeObserver loop|Script error\.?$|chrome-extension:|moz-extension:|safari-extension:|Failed to fetch|Load failed|NetworkError|AbortError|The operation was aborted|Non-Error promise rejection/i
export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  const b = await req.json().catch(() => null)
  if (!b?.message) return json({ ok: true })
  const message = String(b.message).slice(0, 300), stack = String(b.stack || '').slice(0, 1500)
  if (NOISE.test(message) || NOISE.test(stack)) return json({ ok: true })
  const chunk = /Importing a module script failed|Failed to fetch dynamically imported module|ChunkLoadError/i.test(message)
  await logEvent(null, chunk ? 'warn' : 'error', 'site',
    chunk ? 'A visitor had an old copy of the site open during an update (it reloads itself)' : `Error on the website: ${message}`,
    { message, stack, page: String(b.path || '').slice(0, 200), browser: String(req.headers.get('user-agent') || '').slice(0, 200) }, null, 60)
  return json({ ok: true })
}
