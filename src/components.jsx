import { NavLink, Outlet, Navigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { adminApi } from './api'
import { useAuth } from './AuthContext'
import { WanderingEyes } from './WanderingEyes'

const nav = [
  ['/', 'Overview'], ['/projects', 'Projects'], ['/posts', 'Blog'], ['/settings', 'Site settings'], ['/messages', 'Messages'],
]

export function ProtectedRoute() {
  const { session } = useAuth()
  if (!session) return <div className="center-screen"><WanderingEyes label="Checking session…" /><span aria-hidden="true">Checking session…</span></div>
  return session.authenticated ? <Outlet /> : <Navigate to="/studio-admin/login" replace />
}

export function AdminLayout() {
  const { session, logout } = useAuth()
  const [unread, setUnread] = useState(0)
  useEffect(() => {
    document.title = 'Studio Admin'
    document.querySelector('meta[name="robots"]')?.setAttribute('content', 'noindex, nofollow')
    const load = () => adminApi('/dashboard', session.csrfToken).then((data) => setUnread(data.unreadMessages)).catch(() => {})
    load()
    window.addEventListener('messages-updated', load)
    return () => window.removeEventListener('messages-updated', load)
  }, [session.csrfToken])
  return <div className="admin-shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark">K</span><div><strong>Studio</strong><small>Portfolio control</small></div></div>
      <nav aria-label="Studio navigation">
        {nav.map(([path, label]) => <NavLink key={path} to={`/studio-admin${path === '/' ? '' : path}`} end={path === '/'}>
          <span>{label}</span>{label === 'Messages' && unread > 0 && <b className="badge">{unread}</b>}
        </NavLink>)}
      </nav>
      <div className="sidebar-foot"><small>{session.email}</small><button className="text-button" onClick={logout}>Sign out</button></div>
    </aside>
    <main className="admin-main"><Outlet context={{ refreshUnread: () => window.dispatchEvent(new Event('messages-updated')) }} /></main>
  </div>
}

export function PageHeader({ eyebrow = 'Studio Admin', title, action }) {
  return <header className="page-header"><div><small className="eyebrow">{eyebrow}</small><h1>{title}</h1></div>{action}</header>
}

export function Field({ label, error, hint, children }) {
  return <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}{error && <em>{error}</em>}</label>
}

export function Empty({ children }) { return <div className="empty">{children}</div> }
export function Notice({ type = 'success', children }) { return children ? <div className={`notice ${type}`} role={type === 'error' ? 'alert' : 'status'} aria-live="polite"><span className="notice-flag" aria-hidden="true">{type === 'error' ? '!' : '✓'}</span><span>{children}</span></div> : null }

const imageTypes = ['image/jpeg', 'image/png', 'image/webp']
const maxUploadBytes = 4 * 1024 * 1024

async function resizeLargeUpload(file) {
  let bitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new Error('This image could not be opened. Try another JPEG, PNG, or WebP.')
  }
  try {
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height))
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    for (const quality of [0.9, 0.75, 0.6]) {
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', quality))
      if (blob?.type === 'image/webp' && blob.size <= maxUploadBytes) return blob
    }
    throw new Error('This image is too large to upload. Resize it and try again.')
  } finally {
    bitmap.close()
  }
}

export async function uploadImage(file, csrfToken) {
  if (!imageTypes.includes(file.type)) throw new Error('Choose a JPEG, PNG, or WebP image.')
  const image = file.size > maxUploadBytes ? await resizeLargeUpload(file) : file
  const body = new FormData()
  body.append('image', image, image === file ? file.name : 'image.webp')
  return adminApi('/upload', csrfToken, { method: 'POST', body })
}
