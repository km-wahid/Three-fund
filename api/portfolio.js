import pg from 'pg'
import { attachDatabasePool } from '@vercel/functions'
import { createApp } from '../server/app.js'
import { attachProductionFrontend } from '../server/frontend.js'
import { PostgresAdapter } from '../server/postgres.js'
import { vercelBlobStore } from '../server/vercel-blob.js'
import template from '../server/vercel-template.js'

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required on Vercel')
if (!process.env.BLOB_READ_WRITE_TOKEN) throw new Error('Connect a private Vercel Blob store')

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  application_name: 'portfolio-vercel',
  max: 5,
  idleTimeoutMillis: 5_000,
})
attachDatabasePool(pool)
const db = new PostgresAdapter(pool)
const publicUrl = (process.env.PUBLIC_URL || '').replace(/\/$/, '')
const app = createApp(db, {
  production: true,
  trustProxy: true,
  vercel: true,
  publicUrl,
  blobStore: vercelBlobStore,
  uploadLimit: 4 * 1024 * 1024,
})

attachProductionFrontend(app, db, {
  template,
  publicUrl,
  vercel: true,
})

export default app
