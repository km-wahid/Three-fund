import { copySize } from '../site-copy'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { archiveCategoriesFor, archiveCategory, mediaArchives } from '../../shared/media-archives'
import { api } from '../api'
import { useSite } from '../SiteContext'
import { PageLoader, PageState, useMeta } from '../public'

const campaign = 'Campaign Highlights'
const categoryCards = {
  'Video Production': ['▶', 'Commercials, documentaries & more'],
  'Graphics Design': ['✎', 'Social media, print & branding'],
  'Motion Graphics': ['◇', 'Animation & visual effects'],
  'AI Creative Works': ['✦', 'AI-generated visuals & videos'],
  'Behind The Scenes': ['▤', 'The making process'],
}


export default function Portfolio() {
  const { settings } = useSite()
  const [search, setSearch] = useSearchParams()
  const taxonomy = settings.archiveTaxonomy || mediaArchives
  const groups = Object.keys(taxonomy)
  const requested = archiveCategory(search.get('category'))
  const group = groups.find((name) => name === requested || taxonomy[name].includes(requested))
  const selected = group || requested === campaign ? requested : 'All'
  const entries = taxonomy[group] || []
  const overview = selected === 'All' && search.get('view') !== 'projects'
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const featured = projects.filter((project) => project.featured).slice(0, 5)

  useMeta({ title: 'Media Archives', description: 'Explore video production, graphics design, motion graphics, AI creative work, and behind the scenes.' })
  useEffect(() => {
    setLoading(true)
    setError('')
    const query = selected === campaign ? '?campaign=true' : selected === 'All' ? '' : `?category=${encodeURIComponent(selected)}`
    const controller = new AbortController()
    api(`/api/projects${query}`, { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setProjects(data) })
      .catch((reason) => { if (!controller.signal.aborted) setError(reason.message) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [selected])

  function choose(category) {
    setSearch(category === 'All' ? {} : { category })
  }

  return <section className="portfolio-archive">
    <header className="archive-head">
      <h1 style={copySize(settings, "portfolioTitle")}>{settings.portfolioTitle}</h1>
      <div className="filter-bar" role="group" aria-label="Archive categories">
        {['All', ...groups, campaign].map((name) => {
          const active = (group || selected) === name
          return <button key={name} className={active ? 'active' : ''} aria-pressed={active} onClick={() => choose(name)}><span aria-hidden="true">{categoryCards[name]?.[0] || (name === 'All' ? '▦' : '★')}</span> {name}</button>
        })}
      </div>
      {entries.length > 0 && <div className="filter-bar archive-subfilters" role="group" aria-label={`${group} subcategories`}>
        {[group, ...entries].map((name) => <button key={name} className={selected === name ? 'active' : ''} aria-pressed={selected === name} onClick={() => choose(name)}>{name === group ? 'All in category' : name}</button>)}
      </div>}
    </header>

    <div className="portfolio-section">
      {overview && <div className="archive-tile-grid" aria-label="Browse archive categories">
        {groups.map((name) => {
          const [icon, description] = Object.hasOwn(categoryCards, name) ? categoryCards[name] : ['▦', '']
          const categories = archiveCategoriesFor(name, taxonomy)
          const thumbnail = !loading && projects.find((project) => categories.includes(project.category))?.thumbnailUrl
          const image = settings.archiveCovers?.[name] || thumbnail || (name === 'Video Production' ? '/cinema-camera-hero-640.webp' : '')
          return <Link key={name} className="archive-category-tile" to={`/portfolio?${new URLSearchParams({ category: name })}`}>
            {image ? <img src={image} alt="" /> : <span className="archive-category-icon" aria-hidden="true">{icon}</span>}
            <div className="archive-category-caption"><div><h2 style={copySize(settings, "archiveCategoryName")}>{name}</h2>{description && <p>{description}</p>}</div><span aria-hidden="true">→</span></div>
          </Link>
        })}
      </div>}

      <section className="archive-projects" aria-labelledby="archive-projects-heading">
        <div className="archive-projects-heading">
          <h2 id="archive-projects-heading" style={copySize(settings, overview ? "archiveFeaturedLabel" : "archiveAllLabel")}>{overview ? settings.archiveFeaturedLabel : selected === "All" ? settings.archiveAllLabel : selected}</h2>
          {overview && <Link to="/portfolio?view=projects" style={copySize(settings, "archiveViewAllLabel")}>{settings.archiveViewAllLabel} <span aria-hidden="true">→</span></Link>}
        </div>
        {loading ? <PageLoader /> : error ? <PageState title="The work could not be loaded." text={error} /> : <ArchiveProjects settings={settings} projects={overview ? featured : projects} empty={overview ? 'No featured projects yet.' : 'No projects in this category yet.'} />}
      </section>
    </div>
  </section>
}

function ArchiveProjects({ projects, empty, settings }) {
  if (!projects.length) return <p className="public-empty">{empty}</p>
  return <div className="archive-tile-grid">
    {projects.map((project, index) => <Link key={project.id} to={`/portfolio/${project.slug}`} className="archive-project-tile">
      <img src={project.thumbnailUrl} alt="" loading={index < 5 ? 'eager' : 'lazy'} />
      <div className="archive-project-caption">
        <div><small>{project.category}</small><h3 style={copySize(settings, "archiveProjectTitle")}>{project.title}</h3></div>
        {project.duration && <span>{project.duration}</span>}
      </div>
    </Link>)}
  </div>
}
