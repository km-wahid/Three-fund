import { copySize } from '../site-copy'
import { defaultHeroLabels, defaultHeroLabelSize } from '../../shared/hero-labels.js'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSite } from '../SiteContext'
import { useMeta } from '../public'
import { CountUp, Reveal } from '../motion'

export default function Home() {
  const { settings } = useSite()
  const usesDefaultHero = !settings.heroImage || settings.heroImage === '/cinema-camera-hero.png'
  useMeta({ description: settings?.heroSubtitle })
  return <>
    <Reveal as="section" className="hero-section">
      <img className="hero-image" src={usesDefaultHero ? '/cinema-camera-hero-1280.webp' : settings.heroImage} srcSet={usesDefaultHero ? '/cinema-camera-hero-640.webp 640w, /cinema-camera-hero-1280.webp 1280w, /cinema-camera-hero-1672.webp 1672w' : undefined} sizes={usesDefaultHero ? '100vw' : undefined} width="1672" height="941" fetchPriority="high" loading="eager" alt="Professional cinema camera on a film set" />
      <div className="hero-copy"><div className="hero-kicker" style={{ '--hero-label-scale': (settings.heroLabelSize ?? defaultHeroLabelSize) / defaultHeroLabelSize }}>{(settings.heroLabels ?? defaultHeroLabels).map((label, index) => label && <span key={index}>{label}</span>)}</div><h1 style={copySize(settings, "heroHeadline")}>{settings.heroHeadline}</h1><div className="hero-foot"><p style={copySize(settings, "heroSubtitle")}>{settings.heroSubtitle}</p><div><Link className="button-primary" to="/portfolio" style={copySize(settings, "primaryButtonLabel")}>{settings.primaryButtonLabel}</Link><Link className="button-link" to="/contact" style={copySize(settings, "secondaryButtonLabel")}>{settings.secondaryButtonLabel} ↗</Link></div></div></div>
    </Reveal>

    <div className="home-video-sections">
      {settings.backgroundVideoUrl && <LazyBackgroundVideo url={settings.backgroundVideoUrl} />}

      <Reveal as="section" className="public-section services-section"><div className="section-head"><div><small className="section-label" style={copySize(settings, "servicesLabel")}>{settings.servicesLabel}</small><h2 style={copySize(settings, "homeServicesTitle")}>{settings.homeServicesTitle}</h2></div><p style={copySize(settings, "homeServicesIntro")}>{settings.homeServicesIntro}</p></div>
        <div className="service-list">{settings.services.map((service, index) => <article key={`${service.title}-${index}`}><span>{String(index + 1).padStart(2, '0')}</span><h3 style={copySize(settings, "serviceTitle")}>{service.title}</h3><p style={copySize(settings, "serviceDescription")}>{service.description}</p></article>)}</div>
      </Reveal>

      <Reveal as="section" className="stats-strip" aria-label="Selected statistics">{settings.stats.map((stat) => <div key={stat.label}><CountUp value={stat.value} suffix={stat.suffix} style={copySize(settings, "statValue")} /><span style={copySize(settings, "statLabel")}>{stat.label}</span></div>)}</Reveal>
    </div>
  </>
}

function LazyBackgroundVideo({ url }) {
  const ref = useRef(null)
  const [active, setActive] = useState(false)
  useEffect(() => {
    if (!ref.current || !('IntersectionObserver' in window)) { setActive(true); return }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setActive(true); observer.disconnect() }
    }, { threshold: 0.05 })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  return <div ref={ref} className="section-bg-slot">{active && <video className="section-bg-video" autoPlay muted loop playsInline preload="metadata" aria-hidden="true"><source src={url} type="video/mp4" /></video>}</div>
}
