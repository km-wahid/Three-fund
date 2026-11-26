import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import { LiteYouTube, PageLoader, PageState, useMeta } from '../public'
import { Reveal } from '../motion'

export default function ProjectDetail() {
  const { slug } = useParams()
  const [project, setProject] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => { api(`/api/projects/${slug}`).then(setProject).catch((reason) => setError(reason.status === 404 ? 'Project not found' : reason.message)) }, [slug])
  useMeta({ title: project?.title || 'Project', description: project?.description?.slice(0, 155), image: project?.thumbnailUrl, robots: error ? 'noindex, follow' : 'index, follow' })
  if (error) return <PageState title={error} text="The project may have moved or been removed." />
  if (!project) return <PageLoader />
  const externalUrl = project.externalVideoUrl ? new URL(project.externalVideoUrl) : null
  const platform = externalUrl?.hostname.replace(/^www\./i, '')
  return <article className="detail-page"><Reveal as="header" className="detail-head"><Link to="/portfolio" className="back-link">← All work</Link><small className="section-label">{project.category}</small><h1>{project.title}</h1><p>{project.description}</p></Reveal><Reveal>{project.youtubeId ? <LiteYouTube id={project.youtubeId} title={project.title} thumbnail={project.thumbnailUrl} /> : externalUrl ? <a className="external-project-video" href={externalUrl.href}>
      <img src={project.thumbnailUrl} alt="" />
      <span className="button-primary">Watch on {platform} <span aria-hidden="true">↗</span></span>
    </a> : <img className="archive-project-image" src={project.thumbnailUrl} alt={project.title} />}</Reveal><Reveal className="project-facts"><div><small>Tools</small><p>{project.tools.join(' · ') || '—'}</p></div><div><small>Credits</small><p>{project.credits || '—'}</p></div></Reveal></article>
}
