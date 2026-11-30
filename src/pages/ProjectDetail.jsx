import { useSite } from '../SiteContext'
import { copySize } from '../site-copy'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import { LiteYouTube, PageLoader, PageState, useMeta } from '../public'
import { Reveal } from '../motion'

export default function ProjectDetail() {
  const { settings } = useSite()
  const { slug } = useParams()
  const [project, setProject] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => { api(`/api/projects/${slug}`).then(setProject).catch((reason) => setError(reason.status === 404 ? 'Project not found' : reason.message)) }, [slug])
  useMeta({ title: project?.title || 'Project', description: project?.description?.slice(0, 155), image: project?.thumbnailUrl, robots: error ? 'noindex, follow' : 'index, follow' })
  if (error) return <PageState title={error} text="The project may have moved or been removed." />
  if (!project) return <PageLoader />
  const externalUrl = project.externalVideoUrl ? new URL(project.externalVideoUrl) : null
  const platform = externalUrl?.hostname.replace(/^www\./i, '')
  return (
    <article className="detail-page">
      <Reveal>
        {project.youtubeId ? (
          <LiteYouTube id={project.youtubeId} title={project.title} thumbnail={project.thumbnailUrl} />
        ) : externalUrl ? (
          <a className="external-project-video" href={externalUrl.href}>
            <img src={project.thumbnailUrl} alt="" />
            <span className="button-primary">Watch on {platform} <span aria-hidden="true">↗</span></span>
          </a>
        ) : (
          <img className="archive-project-image" src={project.thumbnailUrl} alt={project.title} />
        )}
      </Reveal>
      <Reveal as="header" className="detail-head">
        <h1 title={project.title} style={copySize(settings, "projectTitle")}>{project.title}</h1>
        <ul className="project-tags" aria-label="Project tags">
          {[...new Set([project.category, ...project.tools].filter(Boolean))].map((tag) => <li key={tag}>{tag}</li>)}
        </ul>
        {project.description && <p style={copySize(settings, "projectDescription")}>{project.description}</p>}
      </Reveal>
      {project.credits && <Reveal className="project-facts"><div><small>Credits</small><p>{project.credits}</p></div></Reveal>}
      <Link to="/portfolio" className="back-link" style={copySize(settings, "allWorkLabel")}>← {settings.allWorkLabel}</Link>
    </article>
  )
}
