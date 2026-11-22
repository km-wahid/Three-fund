import { defaultSettings } from './defaults.js'

export async function getSettings(db) {
  const result = { ...defaultSettings }
  for (const row of await db.prepare('SELECT key, value FROM settings').all()) {
    try { result[row.key] = JSON.parse(row.value) } catch { result[row.key] = row.value }
  }
  return result
}

export async function saveSettings(db, settings) {
  const statement = db.prepare(`
    INSERT INTO settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `)
  for (const [key, value] of Object.entries(settings)) await statement.run(key, JSON.stringify(value))
  return getSettings(db)
}
