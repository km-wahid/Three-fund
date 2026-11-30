import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { config } from './config.js'
import { openAppDatabase } from './app-db.js'
import { createApp } from './app.js'
import { attachProductionFrontend } from './frontend.js'

const db = await openAppDatabase()
const app = createApp(db)
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))

if (config.production) {
  attachProductionFrontend(app, db, { dist: path.join(root, 'dist'), publicUrl: config.publicUrl })
}

const server = app.listen(config.port, () => console.log(`Portfolio API listening on http://localhost:${config.port}`))
function shutdown() {
  server.close(async () => { await db.close(); process.exit(0) })
  setTimeout(() => process.exit(1), 10000).unref()
}
process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)
