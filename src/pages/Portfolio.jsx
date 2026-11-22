import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { useSite } from '../SiteContext'
import { PageState, ProjectCard, useMeta } from '../public'

const categories = [
  ['All', 'Highlighted works'],
  ['Short Video', 'Films'],
  ['Documentary', 'Documentaries'],
  ['Graphics', 'Motion graphics'],
]

export default function Portfolio() {
  const { settings } = useSite()
  const [search, setSearch] = useSearchParams()
  const selected = categories.some(([value]) => value === search.get('category')) ? search.get('category') : 'All'
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useMeta({ title: 'Portfolio', description: 'Selected video editing, documentary, and motion graphics projects.' })
  useEffect(() => {
    setLoading(true); setError('')
    const query = selected === 'All' ? '' : `?category=${encodeURIComponent(selected)}`
    api(`/api/projects${query}`).then(setProjects).catch((reason) => setError(reason.message)).finally(() => setLoading(false))
  }, [selected])
  function choose(category) { category === 'All' ? setSearch({}) : setSearch({ category }) }
  return <section className="portfolio-archive">
    <header className="archive-head"><small>Portfolio</small><h1>{settings.portfolioTitle}</h1><span aria-hidden="true">☆</span><div className="filter-bar" role="group" aria-label="Filter projects">{categories.map(([value, label]) => <button key={value} className={selected === value ? 'active' : ''} aria-pressed={selected === value} onClick={() => choose(value)}>{label}</button>)}</div></header>
    <div className="portfolio-section">
      {loading ? <PageState title="Loading work…" /> : error ? <PageState title="The work could not be loaded." text={error} /> : projects.length ? <div className="project-grid archive-grid">{projects.map((project, index) => <ProjectCard key={project.id} project={project} index={index} />)}</div> : <p className="public-empty">No projects in this category yet.</p>}
    </div>
  </section>
}
