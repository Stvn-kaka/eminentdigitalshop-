// Turns whatever link the admin pastes into something the player can show.
// Works for Bunny Stream, YouTube, Vimeo and direct video files (MP4/WebM/HLS). Shared by the site and the server.
export function videoSource(raw) {
  const url = String(raw || '').trim()
  if (!url) return null
  let u
  try { u = new URL(url) } catch { return null }
  const h = u.hostname.replace(/^www\./, '')
  // Bunny Stream: iframe.mediadelivery.net/embed|play/{library}/{video}, video.bunnycdn.com/play/{library}/{video}
  let m = /^\/(?:embed|play)\/(\d+)\/([\w-]+)/.exec(u.pathname)
  if (m && (h === 'iframe.mediadelivery.net' || h === 'video.bunnycdn.com' || h === 'player.mediadelivery.net')) {
    return { kind: 'iframe', host: 'bunny', library: m[1], id: m[2], url: `https://iframe.mediadelivery.net/embed/${m[1]}/${m[2]}?autoplay=false&preload=true&responsive=true` }
  }
  // YouTube (watch, youtu.be, shorts, embed, live)
  if (/(^|\.)youtube\.com$|^youtube-nocookie\.com$|^youtu\.be$/.test(h)) {
    const id = h === 'youtu.be' ? u.pathname.slice(1) : u.searchParams.get('v') || (/^\/(?:embed|shorts|live)\/([\w-]{6,})/.exec(u.pathname) || [])[1]
    if (id) return { kind: 'iframe', host: 'youtube', id, url: `https://www.youtube-nocookie.com/embed/${id.split(/[?&/]/)[0]}?rel=0&modestbranding=1&playsinline=1` }
  }
  // Vimeo (vimeo.com/123, vimeo.com/123/abcdef, player.vimeo.com/video/123?h=…)
  if (/(^|\.)vimeo\.com$/.test(h)) {
    m = /\/(?:video\/)?(\d+)(?:\/([\da-f]+))?/.exec(u.pathname)
    if (m) { const hash = m[2] || u.searchParams.get('h'); return { kind: 'iframe', host: 'vimeo', id: m[1], url: `https://player.vimeo.com/video/${m[1]}?${hash ? `h=${hash}&` : ''}dnt=1&playsinline=1` } }
  }
  // Direct files
  if (/\.(mp4|webm|m4v|mov|m3u8)(\?|$)/i.test(u.pathname + u.search)) return { kind: 'video', host: 'file', url }
  if (u.protocol === 'https:') return { kind: 'iframe', host: 'other', url }
  return null
}
export const hostName = { bunny: 'Bunny Stream', youtube: 'YouTube', vimeo: 'Vimeo', file: 'Video file', other: 'Embedded player' }
