import { extraSiteCopy } from '../shared/site-copy.js'
import { defaultHeroLabels, defaultHeroLabelSize } from '../shared/hero-labels.js'
import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { api } from './api'

const SiteContext = createContext(null)
const fallbackSettings = {
  ...extraSiteCopy,
  textSizes: {},
  siteName: 'Beyond and Beauty', logo: '', favicon: '',
  heroLabels: defaultHeroLabels,
  heroLabelSize: defaultHeroLabelSize,
  heroHeadline: 'Stories shaped in light, sound, and motion.',
  heroSubtitle: 'A portfolio for a filmmaker and video editor.',
  heroImage: '', backgroundVideoUrl: '',
  primaryButtonLabel: 'View portfolio', secondaryButtonLabel: 'Start a project',
  homeServicesTitle: 'From first assembly to final frame.', homeServicesIntro: 'Focused post-production and visual storytelling.',
  aboutPageTitle: 'The person behind the timeline.', aboutPageIntro: 'Observation first. Technique in service of the story.', aboutStoryTitle: 'Stories begin with observation.',
  aboutFinaleTitle: 'Technique should disappear. The feeling should remain.', aboutFinaleText: 'The strongest work draws people deeper into the story.',
  portfolioTitle: 'Media Archives', blogTitle: 'Process, perspective, and the spaces between cuts.',
  contactHeadline: 'Bring the idea. We’ll find its rhythm.', contactIntro: 'Tell me about the project.', contactProjectTypes: ['Video editing', 'Documentary', 'Short video', 'Motion graphics', 'Something else'],
  footerKicker: 'Have a story worth shaping?', footerHeadline: 'Let’s make the frame mean something.',
  accentColor: '#ef4444', backgroundColor: '#0b0809', textColor: '#f7f2f2', font: 'Manrope',
  backgroundMode: 'solid', collageImages: [], animationsEnabled: true,
  socialLinks: { facebook: '', instagram: '', linkedin: '', youtube: '' }, contactEmail: 'hello@example.com', aboutText: 'Filmmaker and editor focused on purposeful visual stories.', aboutPhoto: '',
  services: [], stats: [],
}

function initialSettings() {
  try { return ({ ...fallbackSettings, ...JSON.parse(localStorage.getItem('site-settings-cache')) }) }
  catch { return fallbackSettings }
}

export function SiteProvider({ children }) {
  const { pathname } = useLocation()
  const [settings, setSettings] = useState(initialSettings)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    const load = () => {
      const revision = Number(localStorage.getItem('site-settings-updated'))
      const recentSave = revision > 0 && Date.now() - revision < 60_000
      return api(recentSave ? `/api/settings?revision=${revision}` : '/api/settings').then((data) => {
        if (!active) return
        setSettings({ ...fallbackSettings, ...data })
        localStorage.setItem('site-settings-cache', JSON.stringify(data))
        setError('')
      }).catch((reason) => { if (active) setError(reason.message) })
    }
    const syncTab = (event) => {
      if (event.key !== 'site-content-updated') return
      load()
      window.dispatchEvent(new Event('site-content-updated'))
    }
    load()
    window.addEventListener('storage', syncTab)
    return () => {
      active = false
      window.removeEventListener('storage', syncTab)
    }
  }, [pathname])
  useEffect(() => {
    const update = () => { document.documentElement.dataset.visibility = document.hidden ? 'hidden' : 'visible' }
    update(); document.addEventListener('visibilitychange', update)
    return () => { document.removeEventListener('visibilitychange', update); delete document.documentElement.dataset.visibility }
  }, [])
  useEffect(() => {
    if (!settings) return
    const root = document.documentElement
    root.style.setProperty('--site-accent', settings.accentColor)
    root.style.setProperty('--site-bg', settings.backgroundColor)
    root.style.setProperty('--site-header-bg', settings.headerColor || '')
    root.style.setProperty('--site-footer-bg', settings.footerColor || '')
    root.style.setProperty('--site-icon', settings.iconColor || '')
    root.style.setProperty('--site-text', settings.textColor)
    root.style.setProperty('--site-font', `'${settings.font}', sans-serif`)
    document.documentElement.dataset.animations = settings.animationsEnabled ? 'on' : 'off'
    const favicon = document.querySelector('link[rel="icon"]')
    if (favicon) {
      favicon.dataset.defaultHref ??= favicon.getAttribute('href') || ''
      favicon.setAttribute('href', settings.favicon || favicon.dataset.defaultHref)
    }
  }, [settings])
  const value = useMemo(() => ({ settings, error }), [settings, error])
  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>
}

export const useSite = () => useContext(SiteContext)
