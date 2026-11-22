import test from 'node:test'
import assert from 'node:assert/strict'
import { extractYouTubeId } from './youtube.js'

const id = 'M7lc1UVf-VE'
for (const url of [
  `https://www.youtube.com/watch?v=${id}&feature=share`,
  `https://youtu.be/${id}?t=20`,
  `https://youtube.com/shorts/${id}?si=abc`,
  `https://www.youtube.com/embed/${id}`,
]) test(`extracts IDs from ${new URL(url).pathname}`, () => assert.equal(extractYouTubeId(url), id))

test('rejects deceptive hosts and malformed IDs', () => {
  assert.throws(() => extractYouTubeId(`https://youtube.com.example.com/watch?v=${id}`))
  assert.throws(() => extractYouTubeId('https://youtube.com/watch?v=too-short'))
  assert.throws(() => extractYouTubeId('not a url'))
})
