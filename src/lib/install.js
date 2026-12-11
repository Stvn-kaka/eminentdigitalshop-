import { useEffect, useState } from 'react'
// "Add My Library to your home screen", shared by the welcome sheet and the install strip.
// Android/Chrome fire `beforeinstallprompt` once, often before the library page has loaded, so we catch it here
// at startup (this file is imported from main.jsx). iPhones have no install popup: we show the Share steps instead.
let promptEvent = null
const subs = new Set()
const ping = () => subs.forEach((f) => f())
const store = { get: (k) => { try { return localStorage.getItem(k) } catch { return null } }, set: (k, v) => { try { localStorage.setItem(k, v) } catch {} } }
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); promptEvent = e; ping() })
  window.addEventListener('appinstalled', () => { promptEvent = null; store.set('eds-installed', '1'); ping() })
}
const ua = () => (typeof navigator === 'undefined' ? '' : navigator.userAgent || '')
export const isStandalone = () => typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true)
export const isIOS = () => /iphone|ipad|ipod/i.test(ua()) || (/macintosh/i.test(ua()) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1)
// Gmail, Facebook, Instagram etc. open links in their own browser, where "Add to Home Screen" isn't offered.
export const inAppBrowser = () => /(GSA|FBAN|FBAV|FB_IAB|Instagram|Line\/|Twitter|LinkedInApp|Snapchat|TikTok|; wv\))/i.test(ua())

// mode: 'installed' | 'prompt' (one-tap install) | 'ios' (show Share steps) | 'open-in-browser' | 'none' (can't install here)
export function useInstall() {
  const [, force] = useState(0)
  useEffect(() => { const f = () => force((n) => n + 1); subs.add(f); return () => subs.delete(f) }, [])
  const mode = isStandalone() || store.get('eds-installed') ? 'installed'
    : promptEvent ? 'prompt'
    : inAppBrowser() ? 'open-in-browser'
    : isIOS() ? 'ios'
    : 'none'
  const install = async () => {
    if (!promptEvent) return false
    promptEvent.prompt()
    const { outcome } = await promptEvent.userChoice.catch(() => ({}))
    promptEvent = null; ping()
    if (outcome === 'accepted') store.set('eds-installed', '1')
    return outcome === 'accepted'
  }
  return { mode, install }
}
export const snooze = { until: () => Number(store.get('eds-install-snooze') || 0), set: (days) => store.set('eds-install-snooze', String(Date.now() + days * 864e5)) }
