import { copySize } from './site-copy'
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useSite } from './SiteContext'
import { BackgroundLayer, Reveal } from './motion'
import { WanderingEyes } from './WanderingEyes'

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
      <a href={`mailto:${settings.contactEmail}`} style={copySize(settings, "contactEmail")}>{settings.contactEmail}</a>
      <div className="topbar-socials">{['facebook', 'linkedin', 'youtube'].map((name) => { const value = settings.socialLinks?.[name]; return safeExternal(value) ? <a key={name} href={value} target="_blank" rel="noreferrer" aria-label={name}><SocialIcon name={name} /></a> : <span key={name} className="social-unavailable" title={`Add the ${name} URL in Studio Admin`} aria-label={`${name} link not configured`}><SocialIcon name={name} /></span> })}</div>
    </div>
    <header className="site-header">
      <Link className="site-brand" to="/">{settings.logo ? <img src={settings.logo} alt={settings.siteName} /> : <><BrandMark /><strong style={copySize(settings, "siteName")}>{settings.siteName}</strong></>}</Link>
      <button className="menu-toggle" aria-expanded={open} aria-controls="site-nav" onClick={() => setOpen(!open)}>{open ? 'Close' : 'Menu'}</button>
      <nav id="site-nav" className={open ? 'open' : ''} aria-label="Main navigation">
        <NavLink to="/" end style={copySize(settings, "navHome")}>{settings.navHome}</NavLink><NavLink to="/about" style={copySize(settings, "navAbout")}>{settings.navAbout}</NavLink><NavLink to="/portfolio" style={copySize(settings, "navArchive")}>{settings.navArchive}</NavLink><NavLink to="/blog" style={copySize(settings, "navBlog")}>{settings.navBlog}</NavLink><NavLink to="/contact" style={copySize(settings, "navContact")}>{settings.navContact}</NavLink>
      </nav>
    </header>
    <main id="main-content" className="route-frame" key={`${location.pathname}-${contentRevision}`}><Outlet /></main>
    <SiteFooter settings={settings} />
    <PageScrollButton animationsEnabled={settings.animationsEnabled} />
  </div>
}

function PageScrollButton({ animationsEnabled }) {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 80)
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])

  const label = scrolled ? 'Back to top' : 'Scroll to bottom'
  return (
    <button type="button" className="page-scroll-button" aria-label={label} title={label} onClick={() => {
      const smooth = animationsEnabled && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      window.scrollTo({
        top: scrolled ? 0 : document.documentElement.scrollHeight,
        behavior: smooth ? 'smooth' : 'instant',
      })
    }}>
      <span aria-hidden="true">{scrolled ? '↑' : '↓'}</span>
    </button>
  )
}

function SiteFooter({ settings }) {
  const links = Object.entries(settings.socialLinks || {}).filter(([, value]) => safeExternal(value))
  return <footer className="site-footer"><div><small style={copySize(settings, "footerKicker")}>{settings.footerKicker}</small><h2 style={copySize(settings, "footerHeadline")}>{settings.footerHeadline}</h2><Link className="arrow-link" to="/contact" style={copySize(settings, "conversationLabel")}>{settings.conversationLabel} <span>↗</span></Link></div><div className="footer-bottom"><strong style={copySize(settings, "siteName")}>{settings.siteName}</strong><nav aria-label="Social links">{links.map(([name, value]) => <a key={name} href={value} target="_blank" rel="noreferrer">{name}</a>)}</nav><small>© {new Date().getFullYear()}</small></div></footer>
}

export function PageIntro({ label, title, text, labelStyle, titleStyle, textStyle }) { return <Reveal as="header" className="page-intro"><small className="section-label" style={labelStyle}>{label}</small><h1 style={titleStyle}>{title}</h1>{text && <p style={textStyle}>{text}</p>}</Reveal> }
export function PageState({ title = 'Loading…', text }) { return <div className="public-state"><span className="state-mark">K</span><h1>{title}</h1>{text && <p>{text}</p>}</div> }
export function PageLoader({ full = false }) {
  return <div className={`public-loader${full ? ' full' : ''}`}><WanderingEyes /></div>
}

export function ProjectCard({ project, index }) {
  return <Reveal as={Link} stagger={(index % 2) * 110} className="project-card" to={`/portfolio/${project.slug}`}>
    <div className="project-media"><img src={project.thumbnailUrl} alt="" loading={index > 1 ? 'lazy' : 'eager'} /><span className="project-index">{String(index + 1).padStart(2, '0')}</span><span className="view-cue">{project.youtubeId ? 'View film' : 'View project'} ↗</span></div>
    <div><small>{project.category}</small><h3>{project.title}</h3></div>
  </Reveal>
}

export function LiteYouTube({ id, title, thumbnail }) {
  const { settings } = useSite()
  const [active, setActive] = useState(false)
  if (active) return <div className="video-frame"><iframe src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`} title={title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen /></div>
  return <button className="lite-youtube" onClick={() => setActive(true)} aria-label={`Play ${title}`}><img src={thumbnail} alt="" /><span className="play-button" style={copySize(settings, "playFilmLabel")}><i /> {settings.playFilmLabel}</span></button>
}

export function safeExternal(value) {
  try { return ['http:', 'https:'].includes(new URL(value).protocol) } catch { return false }
}

function SocialIcon({ name }) {
  if (name === 'facebook') return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 8h3V4h-3c-3 0-5 2-5 5v2H6v4h3v7h4v-7h3l1-4h-4V9c0-.7.3-1 1-1Z" /></svg>
  if (name === 'youtube') return <svg viewBox="0 0 24 24" aria-hidden="true"><path className="fill" fillRule="evenodd" d="M23 7.1a3 3 0 0 0-2.1-2.1C19 4.5 12 4.5 12 4.5s-7 0-8.9.5A3 3 0 0 0 1 7.1 31 31 0 0 0 .5 12c0 1.7.2 3.4.5 4.9a3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1c.3-1.5.5-3.2.5-4.9s-.2-3.4-.5-4.9ZM9.6 15.3V8.7l6 3.3-6 3.3Z" /></svg>
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path className="fill" d="M5.4 8.8H2.1V22h3.3V8.8ZM3.7 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM22 14.4c0-4-2.1-5.9-4.9-5.9-1.9 0-3.1 1-3.7 2V8.8h-3.3V22h3.3v-7.3c0-2 .9-3.1 2.6-3.1 1.6 0 2.7 1.1 2.7 3.1V22H22v-7.6Z" /></svg>
}

function BrandMark() {
  return <span className="site-brand-mark" aria-hidden="true"><svg viewBox="0 0 64 64"><path className="camera-body" d="M10 20h10l4-6h16l4 6h10a6 6 0 0 1 6 6v22a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6V26a6 6 0 0 1 6-6Z" /><circle className="lens-ring" cx="32" cy="36" r="14" /><path className="shutter" d="m32 22 5 9 9-2-5 8 6 7-10-1-3 10-4-9-9 1 5-8-7-7 10 1Z" /></svg></span>
}
