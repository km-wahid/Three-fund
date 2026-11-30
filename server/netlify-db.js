import bcrypt from 'bcrypt'
import { getDatabase } from '@netlify/database'
import { defaultSettings } from './defaults.js'

import { PostgresAdapter } from './postgres.js'
export { PostgresAdapter } from './postgres.js'

export async function openNetlifyDatabase() {
  const { pool } = getDatabase()
  const db = new PostgresAdapter(pool)
  for (const [key, value] of Object.entries(defaultSettings)) {
    await pool.query('INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING', [key, JSON.stringify(value)])
  }
  if (Boolean(process.env.ADMIN_EMAIL) !== Boolean(process.env.ADMIN_PASSWORD)) throw new Error('Set both ADMIN_EMAIL and ADMIN_PASSWORD')
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    if (process.env.ADMIN_PASSWORD.length < 12) throw new Error('ADMIN_PASSWORD must contain at least 12 characters')
    const email = process.env.ADMIN_EMAIL.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('ADMIN_EMAIL must be a valid email address')
    const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12)
    await pool.query(`INSERT INTO users (email, password_hash, created_at) VALUES ($1, $2, $3)
      ON CONFLICT (email) DO UPDATE SET password_hash = excluded.password_hash`, [email, passwordHash, new Date().toISOString()])
  }
  return db
}
