export class ApiError extends Error {
  constructor(message, status, fields) {
    super(message)
    this.status = status
    this.fields = fields || {}
  }
}

export async function api(path, options = {}) {
  const headers = new Headers(options.headers)
  if (options.body && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json')
  const response = await fetch(path, {
    credentials: 'same-origin',
    ...options,
    headers,
    body: options.body && !(options.body instanceof FormData) ? JSON.stringify(options.body) : options.body,
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    if (response.status === 401 && path !== '/api/admin/login') window.dispatchEvent(new Event('auth-expired'))
    throw new ApiError(payload.error?.message || 'Request failed', response.status, payload.error?.fields)
  }
  return payload.data
}

export async function adminApi(path, csrfToken, options = {}) {
  const headers = new Headers(options.headers)
  const method = options.method || 'GET'
  if (csrfToken && !['GET', 'HEAD'].includes(method)) headers.set('X-CSRF-Token', csrfToken)
  const data = await api(`/api/admin${path}`, { ...options, headers })
  if (!['GET', 'HEAD'].includes(method) && /^\/(projects|posts|settings)(\/|$)/.test(path)) {
    const revision = String(Date.now())
    if (path === '/settings' || path.startsWith('/settings/')) {
      localStorage.setItem('site-settings-updated', revision)
    }
    localStorage.setItem('site-content-updated', revision)
  }
  return data
}
