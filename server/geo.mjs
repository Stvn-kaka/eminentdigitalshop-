import { json } from './lib.mjs'
// Vercel adds the visitor's country to every request.
export default async (req) => json({ country: req.headers.get('x-vercel-ip-country') || '' })
