// Lets the Web-standard handlers in /server run as Vercel Node functions.
export const wrap = (handler) => async (req, res) => {
  try {
    const proto = req.headers['x-forwarded-proto'] || 'https'
    let body
    if (!['GET', 'HEAD'].includes(req.method)) {
      const b = req.body
      if (b !== undefined && b !== null) body = typeof b === 'string' || Buffer.isBuffer(b) ? b : JSON.stringify(b)
      else { const ch = []; for await (const c of req) ch.push(c); body = Buffer.concat(ch) }
    }
    const headers = { ...req.headers }; delete headers['content-length']
    const r = await handler(new Request(`${proto}://${req.headers.host}${req.url}`, { method: req.method, headers, body }))
    res.statusCode = r.status
    r.headers.forEach((v, k) => res.setHeader(k, v))
    res.end(Buffer.from(await r.arrayBuffer()))
  } catch (e) {
    res.statusCode = 500; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ error: 'Server error. Please try again.' }))
  }
}
