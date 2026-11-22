import test from 'node:test'
import assert from 'node:assert/strict'
import { PostgresAdapter } from './netlify-db.js'

test('adapts SQLite-style statements for Netlify Postgres', async () => {
  const calls = []
  const pool = {
    async query(sql, values) {
      calls.push({ sql, values })
      if (/INSERT INTO projects/.test(sql)) return { rowCount: 1, rows: [{ id: 9 }] }
      return { rowCount: 1, rows: [{ id: 3, slug: values[0] }] }
    },
    end() {},
  }
  const db = new PostgresAdapter(pool)
  const row = await db.prepare('SELECT * FROM projects WHERE slug = ? AND id = ?').get('film', 3)
  const result = await db.prepare('INSERT INTO projects (title) VALUES (?)').run('Film')
  assert.deepEqual(row, { id: 3, slug: 'film' })
  assert.equal(calls[0].sql, 'SELECT * FROM projects WHERE slug = $1 AND id = $2')
  assert.deepEqual(calls[0].values, ['film', 3])
  assert.match(calls[1].sql, /RETURNING id$/)
  assert.equal(result.lastInsertRowid, 9)
})
