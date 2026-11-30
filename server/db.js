import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import { config } from './config.js'
import { defaultSettings } from './defaults.js'
export { getSettings, saveSettings } from './settings-db.js'

export function openDatabase(filename = config.databasePath) {
  if (filename !== ':memory:') fs.mkdirSync(path.dirname(filename), { recursive: true })
  const db = new Database(filename)
  db.pragma('foreign_keys = ON')
  db.pragma('journal_mode = WAL')
  migrate(db)
  return db
}
export function migrate(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL, slug TEXT NOT NULL UNIQUE, category TEXT NOT NULL,
      youtube_id TEXT NOT NULL, custom_thumbnail TEXT, description TEXT NOT NULL DEFAULT '',
      tools TEXT NOT NULL DEFAULT '[]', credits TEXT NOT NULL DEFAULT '', featured INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL, slug TEXT NOT NULL UNIQUE, cover_image TEXT, body TEXT NOT NULL DEFAULT '',
      published INTEGER NOT NULL DEFAULT 0, published_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, email TEXT NOT NULL, project_type TEXT NOT NULL, message TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      csrf_token TEXT NOT NULL, expires_at TEXT NOT NULL, created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);
    CREATE INDEX IF NOT EXISTS projects_sort_idx ON projects(sort_order, created_at);
    CREATE INDEX IF NOT EXISTS posts_publish_idx ON posts(published, published_at);
  `)
  const projectColumns = db.pragma('table_info(projects)').map((column) => column.name)
  if (!projectColumns.includes('campaign_highlight')) {
    db.exec('ALTER TABLE projects ADD COLUMN campaign_highlight INTEGER NOT NULL DEFAULT 0')
  }
  if (!projectColumns.includes('duration')) {
    db.exec("ALTER TABLE projects ADD COLUMN duration TEXT NOT NULL DEFAULT ''")
  }
  if (!projectColumns.includes('external_video_url')) {
    db.exec("ALTER TABLE projects ADD COLUMN external_video_url TEXT NOT NULL DEFAULT ''")
  }
  const insert = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)')
  const transaction = db.transaction(() => {
    for (const [key, value] of Object.entries(defaultSettings)) insert.run(key, JSON.stringify(value))
  })
  transaction()
}
