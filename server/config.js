import dotenv from 'dotenv'
import path from 'node:path'

dotenv.config({ path: ['.env.local', '.env'], quiet: true })

export const config = {
  port: Number(process.env.PORT || 3001),
  databaseUrl: process.env.DATABASE_URL || '',
  databasePath: path.resolve(process.env.DATABASE_PATH || './data/portfolio.db'),
  uploadDir: path.resolve(process.env.UPLOAD_DIR || './uploads'),
  sessionDays: Number(process.env.SESSION_DAYS || 7),
  origins: (process.env.APP_ORIGIN || 'http://localhost:5173').split(',').map((value) => value.trim()),
  production: process.env.NODE_ENV === 'production',
  trustProxy: process.env.TRUST_PROXY === '1',
  publicUrl: (process.env.PUBLIC_URL || '').replace(/\/$/, ''),
}
