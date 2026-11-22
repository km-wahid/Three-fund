import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import request from 'supertest'
import { openDatabase } from './db.js'
import { injectMeta, pageMeta, sitemapXml } from './seo.js'
import { createApp } from './app.js'
import { attachProductionFrontend } from './frontend.js'

function fixture() {
  const db = openDatabase(':memory:')
  const stamp = '2026-01-15T10:00:00.000Z'
  db.prepare(`INSERT INTO projects (title, slug, category, youtube_id, description, tools, credits, featured, sort_order, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, '[]', '', 0, 0, ?, ?)`).run('A Film & Story', 'a-film', 'Documentary', 'M7lc1UVf-VE', 'A project description for search and sharing.', stamp, stamp)
  db.prepare(`INSERT INTO posts (title, slug, body, published, published_at, created_at, updated_at)
    VALUES (?, ?, ?, 1, ?, ?, ?)`).run('Editing < Notes', 'editing-notes', 'A published article body.', stamp, stamp, stamp)
  db.prepare(`INSERT INTO posts (title, slug, body, published, created_at, updated_at)
    VALUES (?, ?, ?, 0, ?, ?)`).run('Draft', 'draft', 'Hidden draft.', stamp, stamp)
  return db
}

test('builds project and post metadata without exposing drafts', async () => {
  const db = fixture()
  const project = await pageMeta(db, '/portfolio/a-film', 'https://portfolio.example')
  assert.match(project.title, /A Film & Story/)
  assert.equal(project.image, 'https://i.ytimg.com/vi/M7lc1UVf-VE/hqdefault.jpg')
  assert.equal((await pageMeta(db, '/blog/editing-notes', 'https://portfolio.example')).type, 'article')
  assert.equal((await pageMeta(db, '/blog/draft', 'https://portfolio.example')).status, 404)
  db.close()
})

test('injects escaped crawler metadata and admin noindex', async () => {
  const db = fixture()
  const template = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  const meta = await pageMeta(db, '/portfolio/a-film', 'https://portfolio.example')
  const html = injectMeta(template, meta, '/portfolio/a-film', 'https://portfolio.example')
  assert.match(html, /A Film &amp; Story/)
  assert.match(html, /ytimg.*hqdefault\.jpg/)
  assert.match(html, /rel="canonical" href="https:\/\/portfolio\.example\/portfolio\/a-film"/)
  assert.equal((await pageMeta(db, '/studio-admin', 'https://portfolio.example')).robots, 'noindex, nofollow')
  db.close()
})

test('generates sitemap from fixed routes, projects, and published posts', async () => {
  const db = fixture()
  const xml = await sitemapXml(db, 'https://portfolio.example')
  assert.match(xml, /<loc>https:\/\/portfolio\.example<\/loc>/)
  assert.match(xml, /portfolio\/a-film/)
  assert.match(xml, /blog\/editing-notes/)
  assert.doesNotMatch(xml, /blog\/draft/)
  db.close()
})

test('serves deep links with metadata, status codes, and admin indexing protection', async () => {
  const db = fixture()
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'portfolio-frontend-'))
  fs.writeFileSync(path.join(directory, 'index.html'), fs.readFileSync(new URL('../index.html', import.meta.url)))
  const app = createApp(db, { uploadDir: path.join(directory, 'uploads'), origins: ['https://portfolio.example'], disableRateLimit: true })
  attachProductionFrontend(app, db, { dist: directory, publicUrl: 'https://portfolio.example' })
  const project = await request(app).get('/portfolio/a-film').expect(200)
  assert.match(project.text, /A Film &amp; Story/)
  await request(app).get('/portfolio/missing').expect(404)
  const admin = await request(app).get('/studio-admin').expect(200)
  assert.equal(admin.headers['x-robots-tag'], 'noindex, nofollow')
  assert.match(admin.text, /noindex, nofollow/)
  db.close()
  fs.rmSync(directory, { recursive: true, force: true })
})
