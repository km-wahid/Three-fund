import { copySize } from '../site-copy'
import { useState } from 'react'
import { api } from '../api'
import { useSite } from '../SiteContext'
import { useMeta } from '../public'

const initial = { name: '', email: '', projectType: '', message: '', website: '' }

export default function Contact() {
  const { settings } = useSite()
  const [form, setForm] = useState(initial)
  const [errors, setErrors] = useState({})
  const [state, setState] = useState('idle')
  const [notice, setNotice] = useState('')
  useMeta({ title: 'Contact', description: 'Start a conversation about your next film, edit, documentary, or motion project.' })
  function update(key, value) { setForm((current) => ({ ...current, [key]: value })) }
  async function submit(event) {
    event.preventDefault(); setState('busy'); setErrors({}); setNotice('')
    const clientErrors = {}
    if (!form.name.trim()) clientErrors.name = 'Name is required'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) clientErrors.email = 'Enter a valid email'
    if (!form.projectType) clientErrors.projectType = 'Choose a project type'
    if (form.message.trim().length < 10) clientErrors.message = 'Message must be at least 10 characters'
    if (Object.keys(clientErrors).length) { setErrors(clientErrors); setNotice('Check the highlighted fields.'); setState('idle'); return }
    try { await api('/api/contact', { method: 'POST', body: form }); setState('sent'); setForm(initial) }
    catch (error) { setErrors(error.fields || {}); setNotice(error.message); setState('idle') }
  }
  return <section className="contact-page"><div className="contact-intro"><small className="section-label" style={copySize(settings, "contactLabel")}>{settings.contactLabel}</small><h1 style={copySize(settings, "contactHeadline")}>{settings.contactHeadline}</h1><p style={copySize(settings, "contactIntro")}>{settings.contactIntro}</p><a href={`mailto:${settings.contactEmail}`} style={copySize(settings, "contactEmail")}>{settings.contactEmail}</a></div>
    {state === 'sent' ? <div className="contact-success"><span>Message received</span><h2>Thanks for reaching out.</h2><p>Your note is now in the Studio inbox. Expect a reply using the email you provided.</p><button className="button-link" onClick={() => setState('idle')}>Send another message ↗</button></div> : <form className="contact-form" onSubmit={submit} noValidate>
      {notice && <div className="form-error" role="alert">{notice}</div>}
      <label><span>Your name</span><input value={form.name} onChange={(e) => update('name', e.target.value)} autoComplete="name" required />{errors.name && <em>{errors.name}</em>}</label>
      <label><span>Email address</span><input type="email" value={form.email} onChange={(e) => update('email', e.target.value)} autoComplete="email" required />{errors.email && <em>{errors.email}</em>}</label>
      <label><span>Project type</span><select value={form.projectType} onChange={(e) => update('projectType', e.target.value)} required><option value="">Choose one</option>{settings.contactProjectTypes.map((type) => <option key={type}>{type}</option>)}</select>{errors.projectType && <em>{errors.projectType}</em>}</label>
      <label><span>Tell me about it</span><textarea rows="7" value={form.message} onChange={(e) => update('message', e.target.value)} required />{errors.message && <em>{errors.message}</em>}</label>
      <label className="honeypot" aria-hidden="true">Website<input value={form.website} onChange={(e) => update('website', e.target.value)} tabIndex="-1" autoComplete="off" /></label>
      <button className="button-primary" disabled={state === 'busy'}>{state === 'busy' ? 'Sending…' : 'Send project enquiry ↗'}</button>
    </form>}
  </section>
}
