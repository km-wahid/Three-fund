import { Link } from 'react-router-dom'
import { useSite } from '../SiteContext'
import { useMeta } from '../public'
import { CountUp, Reveal } from '../motion'

export default function Home() {
  const { settings } = useSite()
  useMeta({ description: settings?.heroSubtitle })
  return <>
    <Reveal as="section" className="hero-section">
      <img className="hero-image" src={settings.heroImage || '/cinema-camera-hero.png'} alt="Professional cinema camera on a film set" />
      <div className="hero-copy"><div className="hero-kicker"><span>Filmmaker</span><span>Video editor</span><span>Visual storyteller</span></div><h1>{settings.heroHeadline}</h1><div className="hero-foot"><p>{settings.heroSubtitle}</p><div><Link className="button-primary" to="/portfolio">{settings.primaryButtonLabel}</Link><Link className="button-link" to="/contact">{settings.secondaryButtonLabel} ↗</Link></div></div></div>
    </Reveal>

    <div className="home-video-sections">
      {settings.backgroundVideoUrl && <video className="section-bg-video" autoPlay muted loop playsInline preload="auto" aria-hidden="true"><source src={settings.backgroundVideoUrl} type="video/mp4" /></video>}

      <Reveal as="section" className="public-section services-section"><div className="section-head"><div><small className="section-label">Services</small><h2>{settings.homeServicesTitle}</h2></div><p>{settings.homeServicesIntro}</p></div>
        <div className="service-list">{settings.services.map((service, index) => <article key={`${service.title}-${index}`}><span>{String(index + 1).padStart(2, '0')}</span><h3>{service.title}</h3><p>{service.description}</p></article>)}</div>
      </Reveal>

      <Reveal as="section" className="stats-strip" aria-label="Selected statistics">{settings.stats.map((stat) => <div key={stat.label}><CountUp value={stat.value} suffix={stat.suffix} /><span>{stat.label}</span></div>)}</Reveal>
    </div>
  </>
}
