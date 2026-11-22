import { openDatabase } from './db.js'
import { extractYouTubeId } from './youtube.js'

const db = openDatabase()
const stamp = new Date().toISOString()
const projects = [
  ['The Quiet Frame', 'the-quiet-frame', 'Short Video', 'https://youtu.be/aqz-KE-bpKQ', 'A clearly labelled demonstration project about finding a human moment inside a busy city.', ['Premiere Pro', 'DaVinci Resolve'], 'Demo concept and edit', 1, 1],
  ['Hands of the River', 'hands-of-the-river', 'Documentary', 'https://www.youtube.com/watch?v=jNQXAC9IVRw', 'A demonstration documentary entry. Replace this copy and video before launch.', ['DaVinci Resolve', 'Audition'], 'Demo direction and post-production', 1, 2],
  ['Signal / Form', 'signal-form', 'Graphics', 'https://www.youtube.com/embed/M7lc1UVf-VE', 'A fictional motion identity study included only to demonstrate the portfolio layout.', ['After Effects', 'Illustrator'], 'Demo motion design', 1, 3],
]
const posts = [
  ['Building rhythm before the first cut', 'building-rhythm-before-the-first-cut', 'Demo editorial copy about planning pace, sound, and visual contrast before an edit begins.\n\nReplace this article with the owner’s real process and experience.'],
  ['Why the smallest detail can hold a scene', 'why-the-smallest-detail-can-hold-a-scene', 'A demonstration post about close observation in documentary work.\n\nThis is placeholder content and does not describe a real commission.'],
]

const insertProject = db.prepare(`INSERT OR IGNORE INTO projects
  (title, slug, category, youtube_id, description, tools, credits, featured, sort_order, created_at, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
const insertPost = db.prepare(`INSERT OR IGNORE INTO posts
  (title, slug, body, published, published_at, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?, ?)`)
db.transaction(() => {
  for (const [title, slug, category, url, description, tools, credits, featured, sortOrder] of projects) {
    insertProject.run(title, slug, category, extractYouTubeId(url), description, JSON.stringify(tools), credits, featured, sortOrder, stamp, stamp)
  }
  for (const [title, slug, body] of posts) insertPost.run(title, slug, body, stamp, stamp, stamp)
})()

console.log('Seed complete: 3 demo projects and 2 demo posts are available.')
db.close()
