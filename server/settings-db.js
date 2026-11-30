import { mediaArchives } from '../shared/media-archives.js'
import { defaultSettings } from './defaults.js'

export const archiveCategoryPrefix = 'archive-category:'
export const archiveTaxonomyKey = 'archive-taxonomy'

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
  const rows = await db.prepare('SELECT key, value FROM settings WHERE key = ? OR key LIKE ? ORDER BY key')
    .all(archiveTaxonomyKey, archiveCategoryPrefix + '%')
  const saved = rows.find((row) => row.key === archiveTaxonomyKey)
  return saved ? JSON.parse(saved.value) : archiveTaxonomy(rows)
}

export async function getSettings(db) {
  const result = { ...defaultSettings }
  const categoryRows = []
  let savedTaxonomy
  for (const row of await db.prepare('SELECT key, value FROM settings ORDER BY key').all()) {
    if (row.key === archiveTaxonomyKey) {
      savedTaxonomy = JSON.parse(row.value)
      continue
    }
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
  result.archiveTaxonomy = savedTaxonomy ?? archiveTaxonomy(categoryRows)
  return result
}

export async function saveSettings(db, settings) {
  const entries = Object.entries(settings)
    .filter(([key]) => key !== 'archiveTaxonomy')
    .map(([key, value]) => [key, JSON.stringify(value)])
  if (entries.length) {
    await db.prepare(`
      INSERT INTO settings (key, value) VALUES ${entries.map(() => '(?, ?)').join(', ')}
      ON CONFLICT(key) DO UPDATE SET value = excluded.value
      WHERE settings.value <> excluded.value
    `).run(...entries.flat())
  }
  return getSettings(db)
}
