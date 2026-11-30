import { copySize } from '../site-copy'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { useSite } from '../SiteContext'
import { PageIntro, useMeta } from '../public'

export default function About() {
  const { settings } = useSite()
  const [projects, setProjects] = useState([])
  const [activeStep, setActiveStep] = useState(0)
  const triggers = useRef([])
  useMeta({ title: 'About', description: settings.aboutText.slice(0, 155), image: settings.aboutPhoto })
  useEffect(() => { api('/api/projects').then(setProjects).catch(() => {}) }, [])
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (entry.isIntersecting) setActiveStep(Number(entry.target.dataset.step))
    }), { rootMargin: '-42% 0px -42%', threshold: 0 })
    triggers.current.forEach((trigger) => trigger && observer.observe(trigger))
    return () => observer.disconnect()
  }, [])
  const tools = useMemo(() => [...new Set(projects.flatMap((project) => project.tools))], [projects])
  const years = settings.stats.find((stat) => /year/i.test(stat.label))
  const steps = [
    { label: settings.aboutChapterIntro, labelKey: "aboutChapterIntro", content: <div className="story-about"><div className="story-portrait">{settings.aboutPhoto ? <img src={settings.aboutPhoto} alt={`Portrait for ${settings.siteName}`} /> : <span>{settings.siteName.slice(0, 1)}</span>}</div><div><small className="section-label" style={copySize(settings, "aboutStoryLabel")}>{settings.aboutStoryLabel}</small><h2 style={copySize(settings, "aboutStoryTitle")}>{settings.aboutStoryTitle}</h2>{settings.aboutText.split(/\n\s*\n/).map((paragraph, index) => <p key={index} style={copySize(settings, "aboutText")}>{paragraph}</p>)}</div></div> },
    { label: settings.aboutChapterWork, labelKey: "aboutChapterWork", content: <div className="story-work"><div><small className="section-label" style={copySize(settings, "aboutWorkLabel")}>{settings.aboutWorkLabel}</small><h2 style={copySize(settings, "aboutWorkTitle")}>{settings.aboutWorkTitle}</h2><p style={copySize(settings, "aboutWorkIntro")}>{settings.aboutWorkIntro}</p></div><div className="story-project-list">{projects.slice(0, 4).map((project, index) => <Link key={project.id} to={`/portfolio/${project.slug}`}><span>{String(index + 1).padStart(2, '0')}</span><strong>{project.title}</strong><small>{project.category}</small><b>↗</b></Link>)}</div></div> },
    { label: settings.aboutChapterNumbers, labelKey: "aboutChapterNumbers", content: <div className="story-numbers"><div><small className="section-label" style={copySize(settings, "aboutNumbersLabel")}>{settings.aboutNumbersLabel}</small><h2 style={copySize(settings, "aboutNumbersTitle")}>{settings.aboutNumbersTitle}</h2></div><div className="story-number-grid"><article><strong>{years?.value ?? '—'}{years?.suffix}</strong><span>{years?.label || 'Years of experience'}</span></article><article><strong>{projects.length}</strong><span>Selected projects</span></article><article><strong>{settings.services.length}</strong><span>Creative disciplines</span></article><article><strong>{tools.length}</strong><span>Production tools</span></article></div></div> },
    { label: settings.aboutChapterCraft, labelKey: "aboutChapterCraft", content: <div className="story-craft"><div><small className="section-label" style={copySize(settings, "aboutCraftLabel")}>{settings.aboutCraftLabel}</small><h2 style={copySize(settings, "aboutCraftTitle")}>{settings.aboutCraftTitle}</h2><p style={copySize(settings, "aboutCraftIntro")}>{settings.aboutCraftIntro}</p></div><div className="story-service-list">{settings.services.map((service, index) => <article key={service.title}><span>{String(index + 1).padStart(2, '0')}</span><div><h3 style={copySize(settings, "serviceTitle")}>{service.title}</h3><p style={copySize(settings, "serviceDescription")}>{service.description}</p></div></article>)}<div className="story-tools">{tools.map((tool) => <span key={tool}>{tool}</span>)}</div></div></div> },
    { label: settings.aboutChapterFinal, labelKey: "aboutChapterFinal", content: <div className="story-finale"><small className="section-label" style={copySize(settings, "aboutFinaleLabel")}>{settings.aboutFinaleLabel}</small><h2 style={copySize(settings, "aboutFinaleTitle")}>{settings.aboutFinaleTitle}</h2><p style={copySize(settings, "aboutFinaleText")}>{settings.aboutFinaleText}</p><Link className="button-primary" to="/contact" style={copySize(settings, "conversationLabel")}>{settings.conversationLabel}</Link></div> },
  ]
  return <>
    <PageIntro label={settings.aboutLabel} title={settings.aboutPageTitle} text={settings.aboutPageIntro} labelStyle={copySize(settings, "aboutLabel")} titleStyle={copySize(settings, "aboutPageTitle")} textStyle={copySize(settings, "aboutPageIntro")} />
    <section className="about-scroll-story">
      <div className="about-story-sticky">
        <nav aria-label="About chapters">{steps.map((step, index) => <button key={step.labelKey} style={copySize(settings, step.labelKey)} className={activeStep === index ? 'active' : ''} onClick={() => triggers.current[index]?.scrollIntoView({ behavior: 'smooth', block: 'center' })}><span>{String(index + 1).padStart(2, '0')}</span>{step.label}</button>)}</nav>
        <div className="about-story-stage" key={activeStep}>{steps[activeStep].content}</div>
        <div className="story-progress" aria-hidden="true"><i style={{ width: `${((activeStep + 1) / steps.length) * 100}%` }} /></div>
      </div>
      <div className="about-story-triggers" aria-hidden="true">{steps.map((step, index) => <div key={step.label} data-step={index} ref={(node) => { triggers.current[index] = node }} />)}<div className="story-tail" /></div>
    </section>
  </>
}
