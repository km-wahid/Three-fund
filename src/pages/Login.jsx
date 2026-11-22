import { useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import { Notice } from '../components'

export default function Login() {
  const { session, login } = useAuth()
  const location = useLocation()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    document.title = 'Sign in — Studio Admin'
    document.querySelector('meta[name="robots"]')?.setAttribute('content', 'noindex, nofollow')
  }, [])
  if (session?.authenticated) return <Navigate to="/studio-admin" replace />
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('')
    try { await login(form.email, form.password) } catch (reason) { setError(reason.message) } finally { setBusy(false) }
  }
  return <main className="login-screen">
    <section className="login-card">
      <div className="brand"><span className="brand-mark">K</span><div><strong>Studio</strong><small>Private workspace</small></div></div>
      <div><small className="eyebrow">Welcome back</small><h1>Shape the next story.</h1><p>Sign in to manage projects, writing, messages, and the visual system.</p></div>
      {location.state?.message && <Notice>{location.state.message}</Notice>}<Notice type="error">{error}</Notice>
      <form onSubmit={submit}>
        <label className="field"><span>Email</span><input type="email" autoComplete="username" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
        <label className="field"><span>Password</span><input type="password" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
        <button className="primary" disabled={busy}>{busy ? 'Signing in…' : 'Enter Studio'}</button>
      </form>
    </section>
  </main>
}
