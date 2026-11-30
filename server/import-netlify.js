import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { getStore } from '@netlify/blobs'
import pg from 'pg'
import sharp from 'sharp'
import './config.js'
import { optimizeImage } from './optimize-image.js'
import { vercelBlobStore } from './vercel-blob.js'

const [mode, directory] = process.argv.slice(2)
if (!['export', 'import'].includes(mode) || !directory) throw new Error('Provide export or import and a private backup directory')

const tables = {
  projects: ['title', 'slug', 'category', 'youtube_id', 'external_video_url', 'custom_thumbnail', 'description', 'tools', 'credits', 'featured', 'campaign_highlight', 'duration', 'sort_order', 'created_at', 'updated_at'],
  posts: ['title', 'slug', 'cover_image', 'body', 'published', 'published_at', 'created_at', 'updated_at'],
  messages: ['name', 'email', 'project_type', 'message', 'is_read', 'created_at'],
  settings: ['key', 'value'],
}
const tableNames = Object.keys(tables)
const imagePath = (name) => path.join(directory, 'uploads', name)
const contentPath = path.join(directory, 'content.json')
const manifestPath = path.join(directory, 'manifest.json')
const digest = (value) => createHash('sha256').update(value).digest('hex')
const writePrivate = (filename, data) => writeFile(filename, data, { mode: 0o600, flag: 'wx' })
const imageKey = /^[a-f0-9-]+\.webp$/i
const rowCounts = (content) => Object.fromEntries(tableNames.map((table) => [table, content[table].length]))
const databaseKey = (url) => url.hostname.replace('-pooler.', '.') + url.pathname

function requireEnv(...names) {
  const missing = names.filter((name) => !process.env[name])
  if (missing.length) throw new Error(`Missing migration configuration: ${missing.join(', ')}`)
}

function getOrigin(value) {
  const url = new URL(value)
  if (!['http:', 'https:'].includes(url.protocol) || url.href !== url.origin + '/') {
    throw new Error('Migration origins must be HTTP(S) origins without paths or credentials')
  }
  return url.origin
}

const urls = /https?:\/\/[^\s"'<>\\()]+|\/uploads\/[a-f0-9-]+\.webp/gi

function verifyReferencedImages(content, names, origins = []) {
  for (const [link] of JSON.stringify(content).matchAll(urls)) {
    const url = URL.canParse(link) ? new URL(link) : null
    if (url && !origins.includes(url.origin)) continue
    const match = (url?.pathname || link).match(/^\/uploads\/([a-f0-9-]+\.webp)$/i)
    if (match && !names.has(match[1])) throw new Error(`Referenced upload is missing: ${match[1]}`)
  }
}

async function exportNetlify() {
  requireEnv('NETLIFY_SOURCE_DATABASE_URL', 'NETLIFY_SOURCE_SITE_ID', 'NETLIFY_SOURCE_TOKEN', 'NETLIFY_SOURCE_ORIGINS')
  const sourceUrl = new URL(process.env.NETLIFY_SOURCE_DATABASE_URL)
  const origins = process.env.NETLIFY_SOURCE_ORIGINS.split(',').map((value) => getOrigin(value.trim()))
  const source = new pg.Client({ connectionString: sourceUrl.href })
  const store = getStore('portfolio-uploads', {
    siteID: process.env.NETLIFY_SOURCE_SITE_ID,
    token: process.env.NETLIFY_SOURCE_TOKEN,
    consistency: 'strong',
  })
  await mkdir(directory, { mode: 0o700 })
  await mkdir(path.join(directory, 'uploads'), { mode: 0o700 })
  try {
    await source.connect()
    await source.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')
    const available = (await source.query(
      "SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = current_schema()",
    )).rows
    const content = {}
    for (const table of tableNames) {
      const order = table === 'settings' ? 'key' : 'id'
      const sourceColumns = new Set(available.filter((column) => column.table_name === table).map((column) => column.column_name))
      const fields = tables[table].filter((key) => sourceColumns.has(key))
      if (!fields.length) throw new Error(`Source table is missing: ${table}`)
      content[table] = (await source.query(`SELECT ${fields.join(', ')} FROM ${table} ORDER BY ${order}`)).rows
    }
    await source.query('COMMIT')

    const images = {}
    for await (const page of store.list({ paginate: true })) {
      for (const { key } of page.blobs) {
        if (!imageKey.test(key)) throw new Error(`Unexpected Netlify upload key: ${key}`)
        const original = await store.get(key, { type: 'arrayBuffer' })
        if (!original) throw new Error(`Could not read Netlify upload: ${key}`)
        const bytes = Buffer.from(original)
        await writePrivate(imagePath(key), bytes)
        images[key] = digest(bytes)
      }
    }
    verifyReferencedImages(content, new Set(Object.keys(images)), origins)
    const payload = JSON.stringify(content)
    await writePrivate(contentPath, payload)
    await writePrivate(manifestPath, JSON.stringify({
      sourceDatabase: databaseKey(sourceUrl), origins, counts: rowCounts(content),
      contentSha256: digest(payload), images,
    }, null, 2) + '\n')
    console.log('Backed up source rows:', rowCounts(content), 'Original images:', Object.keys(images).length)
  } finally {
    await source.end()
  }
}

function replaceSiteUrls(content, origins, targetOrigin) {
  for (const table of ['projects', 'posts', 'settings']) {
    for (const row of content[table]) {
      for (const [key, value] of Object.entries(row)) {
        if (typeof value !== 'string' || key === 'key') continue
        row[key] = value.replace(urls, (link) => {
          const url = URL.canParse(link) ? new URL(link) : null
          if (!url || !origins.includes(url.origin)) return link
          if (url.pathname.startsWith('/uploads/') && imageKey.test(url.pathname.slice('/uploads/'.length))) return url.pathname
          return link.replace(/^https?:\/\/[^/?#]+/i, targetOrigin)
        })
      }
    }
  }
}

async function importBackup() {
  requireEnv('DATABASE_URL_UNPOOLED', 'BLOB_READ_WRITE_TOKEN', 'NETLIFY_TARGET_ORIGIN')
  const targetUrl = new URL(process.env.DATABASE_URL_UNPOOLED)
  const targetOrigin = getOrigin(process.env.NETLIFY_TARGET_ORIGIN)
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
  if (manifest.sourceDatabase === databaseKey(targetUrl)) throw new Error('Source and target must be different databases')

  const payload = await readFile(contentPath)
  if (digest(payload) !== manifest.contentSha256) throw new Error('Backup content checksum mismatch')
  const content = JSON.parse(payload)
  const counts = rowCounts(content)
  if (tableNames.some((table) => counts[table] !== manifest.counts[table])) throw new Error('Backup record count mismatch')
  replaceSiteUrls(content, manifest.origins.map(getOrigin), targetOrigin)

  const images = Object.entries(manifest.images)
  verifyReferencedImages(content, new Set(images.map(([name]) => name)))
  for (const [name, sha256] of images) {
    if (!imageKey.test(name) || digest(await readFile(imagePath(name))) !== sha256) throw new Error(`Backup image checksum mismatch: ${name}`)
  }

  const target = new pg.Client({ connectionString: targetUrl.href })
  async function requireEmptyTarget() {
    for (const table of tableNames) {
      if ((await target.query(`SELECT 1 FROM ${table} LIMIT 1`)).rows.length) {
        throw new Error(`Target ${table} already contains data. Import requires empty content tables.`)
      }
    }
  }

  try {
    await target.connect()
    await requireEmptyTarget()
    for (const [name, sha256] of images) {
      const original = await readFile(imagePath(name))
      if (digest(original) !== sha256) throw new Error(`Backup image changed during import: ${name}`)
      const image = sharp(original, { failOn: 'warning', limitInputPixels: 40_000_000 })
      if ((await image.metadata()).format !== 'webp') throw new Error(`Invalid Netlify WebP upload: ${name}`)
      const { data } = await optimizeImage(image)
      const previous = await vercelBlobStore.get(name)
      if (!previous) {
        await vercelBlobStore.set(name, data)
        if (!data.equals(Buffer.from((await vercelBlobStore.get(name)) || []))) throw new Error(`Uploaded image failed read-back: ${name}`)
      } else if (!data.equals(Buffer.from(previous))) {
        throw new Error(`Target already contains a different image: ${name}`)
      }
    }

    await target.query('BEGIN')
    await target.query(`LOCK TABLE ${tableNames.join(', ')} IN SHARE ROW EXCLUSIVE MODE`)
    await requireEmptyTarget()
    for (const table of tableNames) {
      for (const row of content[table]) {
        const columns = tables[table].filter((key) => Object.hasOwn(row, key))
        const placeholders = columns.map((_, index) => `$${index + 1}`).join(', ')
        await target.query(`INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders})`, columns.map((key) => row[key]))
      }
      const { rows: [{ count }] } = await target.query(`SELECT count(*)::int FROM ${table}`)
      if (count !== counts[table]) throw new Error(`Destination ${table} count mismatch`)
    }
    await target.query('COMMIT')
    console.log('Verified destination rows:', counts, 'Verified destination images:', images.length)
  } finally {
    await target.end()
  }
}

if (mode === 'export') await exportNetlify()
else await importBackup()
