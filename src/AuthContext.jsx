import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { api } from './api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  useEffect(() => {
    api('/api/admin/session').then(setSession).catch(() => setSession({ authenticated: false }))
    const expire = () => setSession({ authenticated: false })
    window.addEventListener('auth-expired', expire)
    return () => window.removeEventListener('auth-expired', expire)
  }, [])

  const value = useMemo(() => ({
    session,
    async login(email, password) {
      const next = await api('/api/admin/login', { method: 'POST', body: { email, password } })
      setSession(next)
    },
    async logout() {
      await api('/api/admin/logout', { method: 'POST', headers: { 'X-CSRF-Token': session.csrfToken } })
      setSession({ authenticated: false })
    },
    refresh: () => api('/api/admin/session').then(setSession),
  }), [session])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
