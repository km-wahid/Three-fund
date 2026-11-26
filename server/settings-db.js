import { mediaArchives } from '../shared/media-archives.js'
import { defaultSettings } from './defaults.js'

export const archiveCategoryPrefix = 'archive-category:'

function archiveTaxonomy(rows) {
  const entries = rows.map((row) => JSON.parse(row.value))
  const taxonomy = Object.fromEntries(Object.entries(mediaArchives).map(([name, children]) => [name, [...children]]))
  for (const { name, parent } of entries) {
    if (!parent) taxonomy[name] = []
  }
  for (const { name, parent } of entries) {
    if (parent && Object.hasOwn(taxonomy, parent)) taxonomy[parent].push(name)
  }
  return taxonomy
}

export async function getArchiveTaxonomy(db) {
  const rows = await db.prepare('SELECT key, value FROM settings WHERE key LIKE ? ORDER BY key').all(archiveCategoryPrefix + '%')
  return archiveTaxonomy(rows)
}

export async function getSettings(db) {
  const result = { ...defaultSettings }
  const categoryRows = []
  for (const row of await db.prepare('SELECT key, value FROM settings ORDER BY key').all()) {
    if (row.key.startsWith(archiveCategoryPrefix)) {
      categoryRows.push(row)
      continue
    }
    try { result[row.key] = JSON.parse(row.value) } catch { result[row.key] = row.value }
  }
  const previousPalette = { accentColor: '#ff0000', backgroundColor: '#000000', textColor: '#f2f1e9' }
  if (Object.entries(previousPalette).every(([key, color]) => result[key]?.toLowerCase() === color)) {
    for (const key of Object.keys(previousPalette)) result[key] = defaultSettings[key]
  }
  result.archiveTaxonomy = archiveTaxonomy(categoryRows)
  return result
}

export async function saveSettings(db, settings) {
  const statement = db.prepare(`
    INSERT INTO settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `)
  for (const [key, value] of Object.entries(settings)) {
    if (key !== 'archiveTaxonomy') await statement.run(key, JSON.stringify(value))
  }
  return getSettings(db)
}
