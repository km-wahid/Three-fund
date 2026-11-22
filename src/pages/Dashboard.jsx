import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import { adminApi } from '../api'
import { PageHeader } from '../components'

export default function Dashboard() {
  const { session } = useAuth()
  const [counts, setCounts] = useState({ projects: '—', posts: '—', unreadMessages: '—' })
  useEffect(() => { adminApi('/dashboard', session.csrfToken).then(setCounts) }, [session.csrfToken])
  return <><PageHeader title="Good work starts with a clear frame." />
    <section className="stat-grid">
      <Link to="projects" className="stat-card"><small>Projects</small><strong>{counts.projects}</strong><span>Manage portfolio →</span></Link>
      <Link to="posts" className="stat-card"><small>Posts</small><strong>{counts.posts}</strong><span>Manage writing →</span></Link>
      <Link to="messages" className="stat-card accent"><small>Unread messages</small><strong>{counts.unreadMessages}</strong><span>Open inbox →</span></Link>
    </section>
    <section className="panel dashboard-note"><small className="eyebrow">Studio workspace</small><h2>Your control room is ready.</h2><p>Publish real work, shape the journal, review enquiries, and tune the complete public experience from one place.</p></section>
  </>
}
