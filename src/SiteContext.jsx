import { createContext, useContext, useEffect, useMemo, useState } from 'react'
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

export function SiteProvider({ children }) {
  const [settings, setSettings] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    const load = () => api('/api/settings').then((data) => { setSettings(data); setError('') }).catch((reason) => { setError(reason.message); setSettings((current) => current || fallbackSettings) })
    let version = ''
    const poll = () => api('/api/content-version').then((next) => {
      if (version && next !== version) { load(); window.dispatchEvent(new Event('site-content-updated')) }
      version = next
    }).catch(() => {})
    const updates = new EventSource('/api/updates')
    updates.onmessage = () => { load(); window.dispatchEvent(new Event('site-content-updated')) }
    load(); poll()
    const timer = window.setInterval(poll, 10000)
    window.addEventListener('focus', load)
    return () => { updates.close(); window.clearInterval(timer); window.removeEventListener('focus', load) }
  }, [])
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
