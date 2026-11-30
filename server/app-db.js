import pg from 'pg'
import { config } from './config.js'
import { openDatabase } from './db.js'
import { PostgresAdapter } from './postgres.js'

export function openAppDatabase() {
  if (!config.databaseUrl) return openDatabase()
  return new PostgresAdapter(new pg.Pool({ connectionString: config.databaseUrl, max: 5 }))
}
