import { getSettings } from './settings-db.js'
import { youtubeThumbnail } from './youtube.js'

const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character])
const summary = (value = '') => String(value).replace(/\s+/g, ' ').trim().slice(0, 160)
const decodeSlug = (value) => { try { return decodeURIComponent(value) } catch { return '' } }

export async function pageMeta(db, pathname, baseUrl) {
  const settings = await getSettings(db)
  const fallback = {
    title: settings.siteName,
    description: summary(settings.heroSubtitle),
    image: settings.logo || '', robots: 'index, follow', status: 200,
  }
  if (pathname.startsWith('/studio-admin')) return { ...fallback, title: `Studio Admin — ${settings.siteName}`, robots: 'noindex, nofollow' }
  if (pathname === '/') return fallback
  if (pathname === '/about') return { ...fallback, title: `About — ${settings.siteName}`, description: summary(settings.aboutText), image: settings.aboutPhoto || settings.logo || '' }
  if (pathname === '/portfolio') return { ...fallback, title: `Media Archives — ${settings.siteName}`, description: 'Explore video production, graphics design, motion graphics, AI creative work, and behind the scenes.' }
  if (pathname === '/blog') return { ...fallback, title: `Journal — ${settings.siteName}`, description: 'Notes on filmmaking, editing, process, and visual storytelling.' }
  if (pathname === '/contact') return { ...fallback, title: `Contact — ${settings.siteName}`, description: 'Start a conversation about your next film, edit, documentary, or motion project.' }

  const projectMatch = pathname.match(/^\/portfolio\/([^/]+)$/)
  if (projectMatch) {
    const project = await db.prepare('SELECT * FROM projects WHERE slug = ?').get(decodeSlug(projectMatch[1]))
    if (!project) return notFound(fallback)
    return { ...fallback, title: `${project.title} — ${settings.siteName}`, description: summary(project.description), image: absolute(project.custom_thumbnail || (project.youtube_id ? youtubeThumbnail(project.youtube_id) : "/cinema-camera-hero-640.webp"), baseUrl), type: project.youtube_id ? 'video.other' : 'website' }
  }
  const postMatch = pathname.match(/^\/blog\/([^/]+)$/)
  if (postMatch) {
    const post = await db.prepare('SELECT * FROM posts WHERE slug = ? AND published = 1').get(decodeSlug(postMatch[1]))
    if (!post) return notFound(fallback)
    return { ...fallback, title: `${post.title} — ${settings.siteName}`, description: summary(post.body), image: absolute(post.cover_image || settings.logo || '', baseUrl), type: 'article' }
  }
  return notFound(fallback)
}

function notFound(fallback) {
  return { ...fallback, title: `Not found — ${fallback.title}`, description: 'The requested page could not be found.', robots: 'noindex, follow', status: 404 }
}

function absolute(value, baseUrl) {
  if (!value) return ''
  try { return new URL(value, baseUrl).href } catch { return '' }
}

export function injectMeta(template, meta, pathname, baseUrl) {
  const canonical = `${baseUrl}${pathname === '/' ? '' : pathname}`
  const tags = [
    `<link rel="canonical" href="${escapeHtml(canonical)}" />`,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
    `<meta property="og:type" content="${escapeHtml(meta.type || 'website')}" />`,
    `<meta property="og:url" content="${escapeHtml(canonical)}" />`,
    meta.image ? `<meta property="og:image" content="${escapeHtml(absolute(meta.image, baseUrl))}" />` : '',
  ].filter(Boolean).join('\n    ')
  return template
    .replace(/<title>.*?<\/title>/s, `<title>${escapeHtml(meta.title)}</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/>/, `<meta name="description" content="${escapeHtml(meta.description)}" />`)
    .replace(/<meta name="robots" content="[^"]*"\s*\/>/, `<meta name="robots" content="${escapeHtml(meta.robots)}" />`)
    .replace(/\s*<meta property="og:type" content="[^"]*"\s*\/>/, '')
    .replace('<!--app-meta-->', tags)
}

export async function sitemapXml(db, baseUrl) {
  const fixed = ['/', '/about', '/portfolio', '/blog', '/contact'].map((pathname) => ({ pathname }))
  const projects = (await db.prepare('SELECT slug, updated_at lastmod FROM projects ORDER BY updated_at DESC').all()).map((item) => ({ pathname: `/portfolio/${item.slug}`, lastmod: item.lastmod }))
  const posts = (await db.prepare('SELECT slug, updated_at lastmod FROM posts WHERE published = 1 ORDER BY updated_at DESC').all()).map((item) => ({ pathname: `/blog/${item.slug}`, lastmod: item.lastmod }))
  const urls = [...fixed, ...projects, ...posts].map(({ pathname, lastmod }) => `  <url><loc>${escapeHtml(`${baseUrl}${pathname === '/' ? '' : pathname}`)}</loc>${lastmod ? `<lastmod>${escapeHtml(lastmod.slice(0, 10))}</lastmod>` : ''}</url>`).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
}
