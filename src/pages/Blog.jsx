import { copySize } from '../site-copy'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { useSite } from '../SiteContext'
import { PageIntro, PageLoader, PageState, useMeta } from '../public'
import { Reveal } from '../motion'

export default function Blog() {
  const { settings } = useSite()
  const [posts, setPosts] = useState([])
  const [fallbackImages, setFallbackImages] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  useMeta({ title: 'Journal', description: 'Notes on filmmaking, editing, process, and visual storytelling.' })
  useEffect(() => {
    api('/api/posts').then(setPosts).catch((reason) => setError(reason.message)).finally(() => setLoading(false))
    api('/api/projects?featured=true&limit=4').then((projects) => setFallbackImages(projects.map((project) => project.thumbnailUrl))).catch(() => {})
  }, [])
  return <><PageIntro label={settings.blogLabel} title={settings.blogTitle} labelStyle={copySize(settings, "blogLabel")} titleStyle={copySize(settings, "blogTitle")} />
    <section className="blog-list public-section">{loading ? <PageLoader /> : error ? <PageState title="The journal could not be loaded." text={error} /> : posts.length ? posts.map((post, index) => <Reveal as={Link} stagger={(index % 3) * 80} className="blog-row" to={`/blog/${post.slug}`} key={post.id}><span>{String(index + 1).padStart(2, '0')}</span><div className="blog-thumb"><img src={post.coverImage || fallbackImages[index % fallbackImages.length] || '/cinema-camera-hero-640.webp'} alt="" loading="lazy" /></div><div><small>{post.publishedAt ? new Date(post.publishedAt).toLocaleDateString('en', { month: 'long', day: 'numeric', year: 'numeric' }) : 'Journal'}</small><h2 style={copySize(settings, "postTitle")}>{post.title}</h2><p style={copySize(settings, "postBody")}>{post.body.split(/\n\s*\n/)[0].slice(0, 180)}</p></div><b>↗</b></Reveal>) : <PageState title="No published stories yet." />}</section>
  </>
}
