import readline from 'node:readline/promises'
import { stdin, stdout } from 'node:process'
import bcrypt from 'bcrypt'
import { openAppDatabase } from './app-db.js'

let email
let password
if (stdin.isTTY) {
  const terminal = readline.createInterface({ input: stdin, output: stdout })
  email = (await terminal.question('Admin email: ')).trim().toLowerCase()
  stdout.write('Admin password (12+ characters): ')
  const write = terminal._writeToOutput.bind(terminal)
  terminal._writeToOutput = () => {}
  password = await terminal.question('')
  terminal._writeToOutput = write
  stdout.write('\n')
  terminal.close()
} else {
  const chunks = []
  for await (const chunk of stdin) chunks.push(chunk)
  ;[email = '', password = ''] = Buffer.concat(chunks).toString('utf8').split(/\r?\n/)
  email = email.trim().toLowerCase()
}

if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address')
if (password.length < 12) throw new Error('Password must be at least 12 characters')

const db = await openAppDatabase()
const passwordHash = await bcrypt.hash(password, 12)
await db.prepare(`INSERT INTO users (email, password_hash, created_at) VALUES (?, ?, ?)
  ON CONFLICT(email) DO UPDATE SET password_hash = excluded.password_hash`).run(email, passwordHash, new Date().toISOString())
await db.prepare('DELETE FROM sessions WHERE user_id = (SELECT id FROM users WHERE email = ?)').run(email)
await db.close()
console.log(`Admin ready: ${email}`)
