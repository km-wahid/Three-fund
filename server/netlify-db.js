import bcrypt from 'bcrypt'
import { getDatabase } from '@netlify/database'
import { defaultSettings } from './defaults.js'

function postgresSql(sql) {
  let index = 0
  return sql.replace(/\?/g, () => `$${++index}`)
}

class PostgresStatement {
  constructor(pool, sql) {
    this.pool = pool
    this.sql = postgresSql(sql)
  }

  async query(values) {
    let sql = this.sql
    if (/^\s*INSERT INTO (projects|posts|users|messages)\b/i.test(sql) && !/\bRETURNING\b/i.test(sql)) sql += ' RETURNING id'
    return this.pool.query(sql, values)
  }

  async all(...values) {
    return (await this.query(values)).rows
  }

  async get(...values) {
    return (await this.query(values)).rows[0]
  }

  async run(...values) {
    const result = await this.query(values)
    return { changes: result.rowCount, lastInsertRowid: result.rows[0]?.id }
  }
}

export class PostgresAdapter {
  constructor(pool) {
    this.pool = pool
  }

  prepare(sql) {
    return new PostgresStatement(this.pool, sql)
  }

  close() {
    return this.pool.end()
  }
}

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
