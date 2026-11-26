const ID_PATTERN = /^[A-Za-z0-9_-]{11}$/

export function extractYouTubeId(input) {
  if (typeof input !== 'string' || !input.trim()) throw new Error('Enter a YouTube URL')

  let url
  try {
    url = new URL(input.trim())
  } catch {
    throw new Error('Enter a valid YouTube URL')
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, '')
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('Use an HTTP or HTTPS YouTube URL without credentials')
  let id = ''
  if (host === 'youtu.be') id = url.pathname.split('/').filter(Boolean)[0] || ''
  else if (host === 'youtube-nocookie.com' && url.pathname.startsWith('/embed/')) id = url.pathname.split('/')[2] || ''
  else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
    if (url.pathname === '/watch') id = url.searchParams.get('v') || ''
    else {
      const [kind, value] = url.pathname.split('/').filter(Boolean)
      if (kind === 'shorts' || kind === 'embed') id = value || ''
    }
  } else throw new Error('Use a youtube.com or youtu.be URL')

  if (!ID_PATTERN.test(id)) throw new Error('The YouTube URL does not contain a valid video ID')
  return id
}

export function youtubeThumbnail(id) {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
}
