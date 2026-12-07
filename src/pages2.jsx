import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Mail, Phone } from 'lucide-react'
import { useSite, useRows } from './lib/site'
import { supabase } from './lib/supabase'
import { Reveal, Socials, primary } from './ui'
const wrap = 'mx-auto max-w-3xl px-5 py-14 [&_p]:max-w-prose'
const Title = ({ children, sub }) => <><h1 className="text-4xl font-bold md:text-5xl">{children}</h1>{sub && <p className="mt-3 text-lg opacity-70">{sub}</p>}</>
const Empty = ({ t }) => <p className="mt-8 rounded-2xl border border-dashed border-black/20 p-8 text-center opacity-75">{t}</p>

export function About() {
  const { s } = useSite()
  return <div className={wrap}><Title sub={s.tagline}>About {s.site_name}</Title>{s.about ? <p className="mt-8 whitespace-pre-line text-lg leading-relaxed opacity-85">{s.about}</p> : <Empty t="The story goes here. Add it from Admin → Content." />}</div>
}

export function Faq() {
  const rows = useRows('faqs')
  const list = rows?.filter((r) => r.is_published !== false)
  return (
    <div className={wrap}><Title sub="Quick answers to common questions.">FAQ</Title>
      {list && !list.length && <Empty t="No questions yet." />}
      <div className="mt-8 space-y-3">{list?.map((r, i) => <Reveal key={r.id} delay={i * 0.04}><details className="group rounded-2xl border border-black/10 bg-white p-5"><summary className="cursor-pointer list-none font-serif text-lg font-semibold marker:hidden">{r.question}</summary><p className="mt-3 whitespace-pre-line opacity-75">{r.answer}</p></details></Reveal>)}</div>
    </div>
  )
}

export function Contact() {
  const { s, links } = useSite()
  const [f, setF] = useState({ name: '', email: '', message: '' }), [st, setSt] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function send(e) {
    e.preventDefault(); setSt('sending')
    const { error } = supabase ? await supabase.from('contact_messages').insert(f) : {}
    setSt(error ? 'error' : 'sent'); if (!error) setF({ name: '', email: '', message: '' })
  }
  const inp = 'min-h-12 w-full rounded-xl border border-black/20 bg-white px-4 py-3 text-base font-normal'
  return (
    <div className={wrap}><Title sub="Questions about a book or an order? Send a message.">Contact</Title>
      <div className="mt-6 flex flex-wrap gap-6 opacity-80">{s.contact_email && <a href={`mailto:${s.contact_email}`} className="flex items-center gap-2"><Mail size={18} />{s.contact_email}</a>}{s.contact_phone && <a href={`tel:${s.contact_phone}`} className="flex items-center gap-2"><Phone size={18} />{s.contact_phone}</a>}</div>
      {links.length > 0 && <div className="mt-4 rounded-2xl bg-brand-dark p-4"><Socials links={links} /></div>}
      {st === 'sent' ? <p className="mt-8 rounded-2xl bg-green-50 p-6 text-brand" role="status">Thank you! Your message was sent.</p> : (
        <form onSubmit={send} className="mt-8 space-y-3">
          <label className="block text-sm font-semibold">Your name<input className={`${inp} mt-1`} autoComplete="name" required value={f.name} onChange={set('name')} /></label>
          <label className="block text-sm font-semibold">Your email<input className={`${inp} mt-1`} type="email" autoComplete="email" inputMode="email" required value={f.email} onChange={set('email')} /><span className="mt-1 block font-normal opacity-70">So we can reply to you.</span></label>
          <label className="block text-sm font-semibold">Your message<textarea className={`${inp} mt-1`} rows={5} required value={f.message} onChange={set('message')} placeholder="Tell us how we can help (for example, your order number)." /></label>
          {st === 'error' && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">Your message did not send. Please check your connection and try again.</p>}
          <button disabled={st === 'sending'} className={`${primary} disabled:opacity-60`}>{st === 'sending' ? 'Sending…' : 'Send message'}</button>
        </form>)}
    </div>
  )
}

const defaults = {
  privacy: 'We collect your email and name only to process your order and send your download links. Payments are handled by Flutterwave; we never see or store your card details. We do not sell your data. To ask us to delete your data, contact us.',
  terms: 'All products are digital and delivered instantly after payment. Purchases are for personal use only and may not be copied, resold or shared. Because files are delivered immediately, refunds are not available unless a file is faulty; contact us and we will help.',
}
export const Legal = ({ kind }) => {
  const { s } = useSite()
  return <div className={wrap}><Title>{kind === 'privacy' ? 'Privacy Policy' : 'Terms & Conditions'}</Title><p className="mt-8 whitespace-pre-line leading-relaxed opacity-85">{s[kind] || defaults[kind]}</p></div>
}

export function Unsubscribe() {
  const [sp] = useSearchParams()
  const [st, setSt] = useState('working')
  useEffect(() => { fetch(`/api/unsubscribe?${sp.toString()}`).then((r) => r.json()).then((j) => setSt(j.ok ? 'done' : 'bad')).catch(() => setSt('bad')) }, [])
  return <div className={wrap}><Title>{st === 'done' ? "You're unsubscribed" : st === 'bad' ? 'That link did not work' : 'Unsubscribing…'}</Title><p className="mt-4 opacity-80" role="status">{st === 'done' ? 'You will not get any more newsletter emails from us. Your purchases and library are not affected.' : st === 'bad' ? 'The link may be incomplete. Contact us and we will remove you straight away.' : 'One moment.'}</p><Link to="/" className={`${primary} mt-6`}>Back to the shop</Link></div>
}
