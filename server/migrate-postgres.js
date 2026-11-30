import { readFile } from 'node:fs/promises'
import pg from 'pg'
import './config.js'

const connectionString = process.env.DATABASE_URL_UNPOOLED
if (!connectionString) throw new Error('Set DATABASE_URL_UNPOOLED before migrating')

const schemaFiles = [
  '20261122000000_create_portfolio.sql',
  '20261126000000_add_archive_project_fields.sql',
  '20261126010000_add_external_project_video.sql',
]

const client = new pg.Client({ connectionString })
try {
  await client.connect()
  await client.query('BEGIN')
  for (const file of schemaFiles) {
    // Apply schema only. Starter content is deliberately external to this list.
    const url = new URL(`../netlify/database/migrations/${file}`, import.meta.url)
    await client.query(await readFile(url, 'utf8'))
  }
  await client.query('COMMIT')
  console.log('Applied portfolio schema to PostgreSQL (3 schema files).')
} finally {
  await client.end()
}
