import { createServer } from 'node:http'
import path from 'node:path'
import { getStore } from '@netlify/blobs'
import { onShutdown } from '@netlify/server'
import { createApp } from '../../server/app.js'
import { attachProductionFrontend } from '../../server/frontend.js'
import { openNetlifyDatabase } from '../../server/netlify-db.js'

const db = await openNetlifyDatabase()
const origins = [process.env.APP_ORIGIN, process.env.URL, process.env.DEPLOY_PRIME_URL].filter(Boolean)
const publicUrl = process.env.PUBLIC_URL || process.env.URL || ''
const app = createApp(db, {
  blobStore: getStore({ name: 'portfolio-uploads', consistency: 'strong' }),
  origins,
  production: true,
  publicUrl,
  trustProxy: true,
})

attachProductionFrontend(app, db, { dist: path.resolve('dist'), publicUrl })
onShutdown(() => db.close())

export default createServer(app)
