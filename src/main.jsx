import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import ErrorBoundary from './ErrorBoundary'
import './index.css'
import './lib/install' // catch the install prompt early, before the library page loads
createRoot(document.getElementById('root')).render(<ErrorBoundary><BrowserRouter><App /></BrowserRouter></ErrorBoundary>)

if ('serviceWorker' in navigator && import.meta.env.PROD) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))

// A page loaded fine, so allow one automatic reload again next time.
setTimeout(() => { try { sessionStorage.removeItem('eds-reloaded') } catch {} }, 10000)
