import { useSite } from '../SiteContext'
import { copySize } from '../site-copy'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import { PageLoader, PageState, useMeta } from '../public'
import { Reveal } from '../motion'

export default function PostDetail() {
  const { settings } = useSite()
  const { slug } = useParams()
  const [post, setPost] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => { api(`/api/posts/${slug}`).then(setPost).catch((reason) => setError(reason.status === 404 ? 'Story not found' : reason.message)) }, [slug])
  useMeta({ title: post?.title || 'Journal', description: post?.body?.slice(0, 155), image: post?.coverImage, robots: error ? 'noindex, follow' : 'index, follow' })
  if (error) return <PageState title={error} text="The story may be unpublished or removed." />
  if (!post) return <PageLoader />
  return <article className="post-detail"><Reveal as="header"><Link className="back-link" to="/blog">← Journal</Link><small className="section-label">{post.publishedAt ? new Date(post.publishedAt).toLocaleDateString('en', { month: 'long', day: 'numeric', year: 'numeric' }) : 'Journal'}</small><h1 style={copySize(settings, "postTitle")}>{post.title}</h1></Reveal>{post.coverImage && <Reveal><img className="post-hero" src={post.coverImage} alt="" /></Reveal>}<Reveal className="post-body">{post.body.split(/\n\s*\n/).map((paragraph, index) => <p key={index} style={copySize(settings, "postBody")}>{paragraph}</p>)}</Reveal></article>
}
