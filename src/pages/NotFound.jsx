import { Link } from 'react-router-dom'
import { useMeta } from '../public'

export default function NotFound() {
  useMeta({ title: 'Not found', description: 'The requested page could not be found.', robots: 'noindex, follow' })
  return <section className="not-found"><span>404</span><h1>This frame is empty.</h1><p>The page may have moved, changed title, or never made the final cut.</p><Link className="button-primary" to="/">Return home</Link></section>
}
