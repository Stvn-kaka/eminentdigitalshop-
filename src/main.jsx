import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import ErrorBoundary from './ErrorBoundary'
import './index.css'
import './lib/install' // catch the install prompt early, before the library page loads
createRoot(document.getElementById('root')).render(<ErrorBoundary><BrowserRouter><App /></BrowserRouter></ErrorBoundary>)

// Keep the installed app up to date: check for a new version on every open / return to the app,
// and when one is ready, reload once so people see it straight away (no reinstall needed).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').then((reg) => {
    const check = () => reg.update().catch(() => {})
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check() })
    setInterval(check, 30 * 60 * 1000)
  }).catch(() => {}))
  let reloaded = false
  const hadController = !!navigator.serviceWorker.controller
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // Only reload when an older version was running (not on the very first install), and never twice.
    if (!hadController || reloaded || /\/(checkout|order\/success)/.test(location.pathname)) return
    reloaded = true; location.reload()
  })
}

// A page loaded fine, so allow one automatic reload again next time.
setTimeout(() => { try { sessionStorage.removeItem('eds-reloaded') } catch {} }, 10000)

// Send real errors from visitors' browsers to the admin's System page (at most 5 per visit).
let sent = 0
const reportError = (message, stack) => {
  if (!import.meta.env.PROD || sent >= 5 || !message) return
  sent++
  fetch('/api/log', { method: 'POST', headers: { 'content-type': 'application/json' }, keepalive: true, body: JSON.stringify({ message: String(message), stack: String(stack || ''), path: location.pathname }) }).catch(() => {})
}
window.addEventListener('error', (e) => reportError(e.message, e.error?.stack))
window.addEventListener('unhandledrejection', (e) => reportError(e.reason?.message || e.reason, e.reason?.stack))
window.edsReportError = reportError
