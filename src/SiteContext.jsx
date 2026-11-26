import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { api } from './api'

const SiteContext = createContext(null)
const fallbackSettings = {
  siteName: 'Beyond and Beauty', logo: '', favicon: '',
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
  accentColor: '#ff0000', backgroundColor: '#000000', textColor: '#f2f1e9', font: 'Manrope',
  backgroundMode: 'gradient', collageImages: [], animationsEnabled: true,
  socialLinks: { facebook: '', instagram: '', linkedin: '', youtube: '' }, contactEmail: 'hello@example.com', aboutText: 'Filmmaker and editor focused on purposeful visual stories.', aboutPhoto: '',
  services: [], stats: [],
}

function initialSettings() {
  try { return JSON.parse(localStorage.getItem('site-settings-cache')) || fallbackSettings }
  catch { return fallbackSettings }
}

export function SiteProvider({ children }) {
  const { pathname } = useLocation()
  const [settings, setSettings] = useState(initialSettings)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    const load = () => api('/api/settings').then((data) => {
      if (!active) return
      setSettings(data)
      localStorage.setItem('site-settings-cache', JSON.stringify(data))
      setError('')
    }).catch((reason) => { if (active) setError(reason.message) })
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
    root.style.setProperty('--site-text', settings.textColor)
    root.style.setProperty('--site-font', `'${settings.font}', sans-serif`)
    document.documentElement.dataset.animations = settings.animationsEnabled ? 'on' : 'off'
    let favicon = document.querySelector('link[rel="icon"]')
    if (settings.favicon) {
      if (!favicon) { favicon = document.createElement('link'); favicon.rel = 'icon'; document.head.append(favicon) }
      favicon.href = settings.favicon
    }
  }, [settings])
  const value = useMemo(() => ({ settings, error }), [settings, error])
  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>
}

export const useSite = () => useContext(SiteContext)
