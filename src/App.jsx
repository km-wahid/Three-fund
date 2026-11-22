import { useEffect, useState } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './AuthContext'
import { SiteProvider } from './SiteContext'
import { AdminLayout, ProtectedRoute } from './components'
import { PublicLayout } from './public'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Projects from './pages/Projects'
import AdminPosts from './pages/Posts'
import Settings from './pages/Settings'
import Messages from './pages/Messages'
import Home from './pages/Home'
import About from './pages/About'
import Portfolio from './pages/Portfolio'
import ProjectDetail from './pages/ProjectDetail'
import Blog from './pages/Blog'
import PostDetail from './pages/PostDetail'
import Contact from './pages/Contact'
import NotFound from './pages/NotFound'

function PublicRoutes() {
  const [contentRevision, setContentRevision] = useState(0)
  useEffect(() => {
    const refresh = () => setContentRevision((current) => current + 1)
    window.addEventListener('site-content-updated', refresh)
    return () => window.removeEventListener('site-content-updated', refresh)
  }, [])
  return <SiteProvider><PublicLayout contentRevision={contentRevision} /></SiteProvider>
}

export default function App() {
  return <AuthProvider><BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Routes>
    <Route path="/studio-admin/login" element={<Login />} />
    <Route element={<ProtectedRoute />}>
      <Route path="/studio-admin" element={<AdminLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="projects" element={<Projects />} />
        <Route path="posts" element={<AdminPosts />} />
        <Route path="settings" element={<Settings />} />
        <Route path="messages" element={<Messages />} />
      </Route>
    </Route>
    <Route element={<PublicRoutes />}>
      <Route path="/" element={<Home />} />
      <Route path="/about" element={<About />} />
      <Route path="/portfolio" element={<Portfolio />} />
      <Route path="/portfolio/:slug" element={<ProjectDetail />} />
      <Route path="/blog" element={<Blog />} />
      <Route path="/blog/:slug" element={<PostDetail />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="*" element={<NotFound />} />
    </Route>
  </Routes></BrowserRouter></AuthProvider>
}
