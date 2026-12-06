import { createContext, useContext, useEffect, useState } from 'react'
import { naira } from './data'

// Prices: Nigeria pays the fixed naira price. Everyone else pays the USD price,
// shown in their own currency (converted) so it reads naturally.
const CUR = { US: 'USD', GB: 'GBP', IE: 'EUR', DE: 'EUR', FR: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR', BE: 'EUR', PT: 'EUR', AT: 'EUR', FI: 'EUR', GR: 'EUR', CA: 'CAD', AU: 'AUD', NZ: 'NZD', GH: 'GHS', KE: 'KES', ZA: 'ZAR', UG: 'UGX', TZ: 'TZS', RW: 'RWF', ZM: 'ZMW', EG: 'EGP', MA: 'MAD', CM: 'XAF', SN: 'XOF', CI: 'XOF', BJ: 'XOF', TG: 'XOF', IN: 'INR', PK: 'PKR', AE: 'AED', SA: 'SAR', QA: 'QAR', SG: 'SGD', MY: 'MYR', PH: 'PHP', JP: 'JPY', CN: 'CNY', BR: 'BRL', MX: 'MXN', CH: 'CHF', SE: 'SEK', NO: 'NOK', DK: 'DKK', PL: 'PLN', TR: 'TRY', IL: 'ILS' }
const Ctx = createContext({ country: '', ngn: true, fmt: (p) => naira(p.price_kobo), fmtTotal: () => '', charge: () => ({ currency: 'NGN', minor: 0 }), note: '' })
export const useMoney = () => useContext(Ctx)

const guessCountry = () => {
  try { if (Intl.DateTimeFormat().resolvedOptions().timeZone === 'Africa/Lagos') return 'NG' } catch {}
  return ''
}
async function getCountry() {
  const c = sessionStorage.getItem('country')
  if (c) return c
  const r = await fetch('/api/geo').then((x) => x.json()).catch(() => ({}))
  const v = r.country || guessCountry() || 'US'
  sessionStorage.setItem('country', v)
  return v
}
async function getRates() {
  try { const c = JSON.parse(localStorage.getItem('fx') || 'null'); if (c && Date.now() - c.t < 12 * 3600e3) return c.r } catch {}
  const j = await fetch('https://open.er-api.com/v6/latest/USD').then((x) => x.json()).catch(() => null)
  if (j?.rates) { try { localStorage.setItem('fx', JSON.stringify({ t: Date.now(), r: j.rates })) } catch {} return j.rates }
  return null
}

const format = (amount, cur) => {
  const d = amount >= 100 || Number.isInteger(amount) ? 0 : 2
  return new Intl.NumberFormat(undefined, { style: 'currency', currency: cur, minimumFractionDigits: d, maximumFractionDigits: d }).format(amount)
}

// Which currency an order is charged in (the server makes the same choice).
export const chargeFor = (list, country) => {
  const usd = country !== 'NG' && list.length > 0 && list.every((p) => p.price_usd_cents != null)
  return usd ? { currency: 'USD', minor: list.reduce((s, p) => s + p.price_usd_cents, 0) } : { currency: 'NGN', minor: list.reduce((s, p) => s + p.price_kobo, 0) }
}

export function MoneyProvider({ children }) {
  const [country, setCountry] = useState(() => (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('country')) || guessCountry())
  const [rates, setRates] = useState(null)
  useEffect(() => { getCountry().then((c) => { setCountry(c); if (c !== 'NG') getRates().then(setRates) }) }, [])
  const ngn = country === 'NG'
  const local = CUR[country] || 'USD'
  // amount in USD (major units) -> visitor's currency text
  const show = (usd) => {
    if (usd === 0) return 'Free'
    if (local === 'USD' || !rates?.[local]) return format(usd, 'USD')
    return format(usd * rates[local], local)
  }
  const toUsd = (p) => (p.price_usd_cents != null ? p.price_usd_cents / 100 : rates?.NGN ? p.price_kobo / 100 / rates.NGN : null)
  const fmt = (p, field = 'price') => {
    const kobo = field === 'compare' ? p.compare_at_price_kobo : p.price_kobo
    const cents = field === 'compare' ? p.compare_at_price_usd_cents : p.price_usd_cents
    if (ngn) return naira(kobo)
    if (cents != null) return show(cents / 100)
    const u = field === 'compare' ? (rates?.NGN ? kobo / 100 / rates.NGN : null) : toUsd(p)
    return u == null ? naira(kobo) : show(u)
  }
  const fmtTotal = (list) => {
    const c = chargeFor(list, ngn ? 'NG' : country)
    if (c.currency === 'NGN') return ngn || !rates?.NGN ? naira(c.minor) : show(c.minor / 100 / rates.NGN)
    return show(c.minor / 100)
  }
  const charge = (list) => chargeFor(list, ngn ? 'NG' : country)
  const note = (list) => {
    if (ngn) return ''
    const c = charge(list)
    if (c.minor === 0) return ''
    const exact = c.currency === 'USD' ? format(c.minor / 100, 'USD') : naira(c.minor)
    return local === c.currency ? '' : `You'll be charged ${exact}. Your bank converts it at checkout.`
  }
  return <Ctx.Provider value={{ country, ngn, fmt, fmtTotal, charge, note }}>{children}</Ctx.Provider>
}
