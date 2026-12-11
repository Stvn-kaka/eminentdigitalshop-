import { useEffect, useState } from 'react'
// "Add My Library to your home screen", shared by the welcome sheet and the install strip.
// Android/Chrome fire `beforeinstallprompt` once, often before the library page has loaded, so we catch it here
// at startup (this file is imported from main.jsx). iPhones have no install popup: we show the Share steps instead.
let promptEvent = null
const subs = new Set()
const ping = () => subs.forEach((f) => f())
const store = { get: (k) => { try { return localStorage.getItem(k) } catch { return null } }, set: (k, v) => { try { localStorage.setItem(k, v) } catch {} } }
export const markInstalled = () => { store.set('eds-installed', '1'); ping() }
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); promptEvent = e; ping() })
  window.addEventListener('appinstalled', () => { promptEvent = null; markInstalled() })
  // Opened as the app: remember it (on Android the browser shares this memory, so it stops offering "Install").
  setTimeout(() => { if (isStandalone()) markInstalled() }, 0)
  // Android Chrome can tell us directly whether EDS Library is installed.
  navigator.getInstalledRelatedApps?.().then((apps) => { if (apps?.length) markInstalled() }).catch(() => {})
}
const ua = () => (typeof navigator === 'undefined' ? '' : navigator.userAgent || '')
export const isStandalone = () => typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true)
export const isIOS = () => /iphone|ipad|ipod/i.test(ua()) || (/macintosh/i.test(ua()) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1)
// Gmail, Facebook, Instagram etc. open links in their own browser, where "Add to Home Screen" isn't offered.
export const inAppBrowser = () => /(GSA|FBAN|FBAV|FB_IAB|Instagram|Line\/|Twitter|LinkedInApp|Snapchat|TikTok|; wv\))/i.test(ua())

export const isAndroid = () => /android/i.test(ua())
const mobile = () => isAndroid() || isIOS() || /mobi/i.test(ua())
// Which browser, so the steps match what's on screen.
export const browser = () => {
  const u = ua()
  if (/SamsungBrowser/i.test(u)) return 'samsung'
  if (/Firefox|FxiOS/i.test(u)) return 'firefox'
  if (/OPR\/|Opera/i.test(u)) return 'opera'
  if (/Edg\//i.test(u)) return 'edge'
  if (/CriOS|Chrome/i.test(u)) return 'chrome'
  if (/Safari/i.test(u)) return 'safari'
  return 'other'
}
// mode: 'app' (running as the installed app) | 'installed' (in the browser, app already on this phone) | 'prompt' (one-tap install popup) | 'ios' | 'android' | 'desktop' (show steps)
//       | 'open-in-browser' (inside Gmail/Facebook etc.) | 'none' (this browser can't install apps)
export function useInstall() {
  const [, force] = useState(0)
  useEffect(() => { const f = () => force((n) => n + 1); subs.add(f); return () => subs.delete(f) }, [])
  const b = browser()
  const mode = isStandalone() ? 'app' : store.get('eds-installed') ? 'installed'
    : promptEvent ? 'prompt'
    : inAppBrowser() ? 'open-in-browser'
    : isIOS() ? 'ios'
    : isAndroid() ? 'android'
    : !mobile() && ['chrome', 'edge', 'safari'].includes(b) ? 'desktop'
    : 'none'
  const install = async () => {
    if (!promptEvent) return false
    promptEvent.prompt()
    const { outcome } = await promptEvent.userChoice.catch(() => ({}))
    promptEvent = null; ping()
    if (outcome === 'accepted') store.set('eds-installed', '1')
    return outcome === 'accepted'
  }
  return { mode, install, browser: b, mobile: mobile() }
}
export const snooze = { until: () => Number(store.get('eds-install-snooze') || 0), set: (days) => store.set('eds-install-snooze', String(Date.now() + days * 864e5)) }
