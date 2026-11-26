import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useSite } from './SiteContext'
import { BackgroundLayer, Reveal } from './motion'

export function useMeta({ title, description, image, robots = 'index, follow' }) {
  const { settings } = useSite()
  useEffect(() => {
    const fullTitle = title ? `${title} — ${settings?.siteName || 'Portfolio'}` : settings?.siteName || 'Portfolio'
    document.title = fullTitle
    setMeta('description', description || settings?.heroSubtitle || '')
    setMeta('robots', robots)
    setProperty('og:title', fullTitle)
    setProperty('og:description', description || settings?.heroSubtitle || '')
    setProperty('og:type', 'website')
    setProperty('og:url', `${window.location.origin}${window.location.pathname}`)
    if (image) setProperty('og:image', new URL(image, window.location.origin).href)
    else document.querySelector('meta[property="og:image"]')?.remove()
    let canonical = document.querySelector('link[rel="canonical"]')
    if (!canonical) { canonical = document.createElement('link'); canonical.rel = 'canonical'; document.head.append(canonical) }
    canonical.href = `${window.location.origin}${window.location.pathname}`
  }, [title, description, image, robots, settings])
}

function setMeta(name, content) {
  let element = document.querySelector(`meta[name="${name}"]`)
  if (!element) { element = document.createElement('meta'); element.name = name; document.head.append(element) }
  element.content = content
}
function setProperty(property, content) {
  let element = document.querySelector(`meta[property="${property}"]`)
  if (!element) { element = document.createElement('meta'); element.setAttribute('property', property); document.head.append(element) }
  element.content = content
}

export function PublicLayout({ contentRevision = 0 }) {
  const { settings } = useSite()
  const [open, setOpen] = useState(false)
  const location = useLocation()
  useEffect(() => { setOpen(false); window.scrollTo({ top: 0, behavior: 'auto' }) }, [location.pathname])
  if (!settings) return <PageLoader full />
  return <div className="public-site">
    <BackgroundLayer />
    <a className="skip-link" href="#main-content">Skip to content</a>
    <div className="site-topbar">
      <a href={`mailto:${settings.contactEmail}`}>{settings.contactEmail}</a>
      <div className="topbar-socials">{['facebook', 'instagram', 'linkedin'].map((name) => { const value = settings.socialLinks?.[name]; return safeExternal(value) ? <a key={name} href={value} target="_blank" rel="noreferrer" aria-label={name}><SocialIcon name={name} /></a> : <span key={name} className="social-unavailable" title={`Add the ${name} URL in Studio Admin`} aria-label={`${name} link not configured`}><SocialIcon name={name} /></span> })}</div>
    </div>
    <header className="site-header">
      <Link className="site-brand" to="/">{settings.logo ? <img src={settings.logo} alt={settings.siteName} /> : <><BrandMark /><strong>{settings.siteName}</strong></>}</Link>
      <button className="menu-toggle" aria-expanded={open} aria-controls="site-nav" onClick={() => setOpen(!open)}>{open ? 'Close' : 'Menu'}</button>
      <nav id="site-nav" className={open ? 'open' : ''} aria-label="Main navigation">
        <NavLink to="/" end>Home</NavLink><NavLink to="/about">About</NavLink><NavLink to="/portfolio">Media Archives</NavLink><NavLink to="/blog">Blog &amp; News</NavLink><NavLink to="/contact">Contact</NavLink>
      </nav>
    </header>
    <main id="main-content" className="route-frame" key={`${location.pathname}-${contentRevision}`}><Outlet /></main>
    <SiteFooter settings={settings} />
  </div>
}

function SiteFooter({ settings }) {
  const links = Object.entries(settings.socialLinks || {}).filter(([, value]) => safeExternal(value))
  return <footer className="site-footer"><div><small>{settings.footerKicker}</small><h2>{settings.footerHeadline}</h2><Link className="arrow-link" to="/contact">Start a conversation <span>↗</span></Link></div><div className="footer-bottom"><strong>{settings.siteName}</strong><nav aria-label="Social links">{links.map(([name, value]) => <a key={name} href={value} target="_blank" rel="noreferrer">{name}</a>)}</nav><small>© {new Date().getFullYear()}</small></div></footer>
}

export function PageIntro({ label, title, text }) { return <Reveal as="header" className="page-intro"><small className="section-label">{label}</small><h1>{title}</h1>{text && <p>{text}</p>}</Reveal> }
export function PageState({ title = 'Loading…', text }) { return <div className="public-state"><span className="state-mark">K</span><h1>{title}</h1>{text && <p>{text}</p>}</div> }
export function PageLoader({ full = false }) { return <div className={`public-loader ${full ? 'full' : ''}`} role="status" aria-label="Loading"><span className="loader-aperture" aria-hidden="true"><i /><i /><i /><i /><i /><i /></span><span className="loader-track" aria-hidden="true"><b /></span></div> }

export function ProjectCard({ project, index }) {
  return <Reveal as={Link} stagger={(index % 2) * 110} className="project-card" to={`/portfolio/${project.slug}`}>
    <div className="project-media"><img src={project.thumbnailUrl} alt="" loading={index > 1 ? 'lazy' : 'eager'} /><span className="project-index">{String(index + 1).padStart(2, '0')}</span><span className="view-cue">{project.youtubeId ? 'View film' : 'View project'} ↗</span></div>
    <div><small>{project.category}</small><h3>{project.title}</h3></div>
  </Reveal>
}

export function LiteYouTube({ id, title, thumbnail }) {
  const [active, setActive] = useState(false)
  if (active) return <div className="video-frame"><iframe src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`} title={title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen /></div>
  return <button className="lite-youtube" onClick={() => setActive(true)} aria-label={`Play ${title}`}><img src={thumbnail} alt="" /><span className="play-button"><i /> Play film</span></button>
}

export function safeExternal(value) {
  try { return ['http:', 'https:'].includes(new URL(value).protocol) } catch { return false }
}

function SocialIcon({ name }) {
  if (name === 'facebook') return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 8h3V4h-3c-3 0-5 2-5 5v2H6v4h3v7h4v-7h3l1-4h-4V9c0-.7.3-1 1-1Z" /></svg>
  if (name === 'instagram') return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" className="fill" /></svg>
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9v12M6 6v.01M10 21V9h4v2c1-2 6-3 6 3v7M10 16c0-3 4-4 4 0v5" /></svg>
}

function BrandMark() {
  return <span className="site-brand-mark" aria-hidden="true"><svg viewBox="0 0 64 64"><path className="camera-body" d="M10 20h10l4-6h16l4 6h10a6 6 0 0 1 6 6v22a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6V26a6 6 0 0 1 6-6Z" /><circle className="lens-ring" cx="32" cy="36" r="14" /><path className="shutter" d="m32 22 5 9 9-2-5 8 6 7-10-1-3 10-4-9-9 1 5-8-7-7 10 1Z" /></svg></span>
}
