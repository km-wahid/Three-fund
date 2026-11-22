import { useEffect, useState } from 'react'
import { useAuth } from '../AuthContext'
import { adminApi } from '../api'
import { Empty, Field, Notice, PageHeader, uploadImage } from '../components'

const blank = { title: '', category: 'Short Video', youtubeUrl: '', customThumbnail: '', description: '', tools: '', credits: '', featured: false, sortOrder: 0 }

export default function Projects() {
  const { session } = useAuth()
  const [items, setItems] = useState([])
  const [form, setForm] = useState(null)
  const [errors, setErrors] = useState({})
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const load = () => adminApi('/projects', session.csrfToken).then(setItems)
  useEffect(() => { load() }, [])
  function edit(item) {
    setErrors({}); setNotice('')
    setForm(item ? { ...item, youtubeUrl: `https://youtu.be/${item.youtubeId}`, tools: item.tools.join(', ') } : { ...blank })
  }
  async function save(event) {
    event.preventDefault(); setBusy(true); setErrors({}); setNotice('')
    try {
      const method = form.id ? 'PUT' : 'POST'
      await adminApi(`/projects${form.id ? `/${form.id}` : ''}`, session.csrfToken, { method, body: form })
      await load(); setForm(null); setNotice(form.id ? 'Project updated.' : 'Project added.')
    } catch (error) { setErrors(error.fields || {}); setNotice(error.message) } finally { setBusy(false) }
  }
  async function remove(item) {
    if (!window.confirm(`Delete “${item.title}”? Uploaded images will remain available.`)) return
    await adminApi(`/projects/${item.id}`, session.csrfToken, { method: 'DELETE' }); await load(); setNotice('Project deleted.')
  }
  async function upload(event) {
    const file = event.target.files?.[0]
    if (!file) return
    setBusy(true)
    try { const image = await uploadImage(file, session.csrfToken); setForm((current) => ({ ...current, customThumbnail: image.url })) }
    catch (error) { setNotice(error.message) } finally { setBusy(false) }
  }
  return <><PageHeader title="Projects" action={<button className="primary" onClick={() => edit(null)}>Add project</button>} />
    <Notice type={Object.keys(errors).length ? 'error' : 'success'}>{notice}</Notice>
    {form && <section className="panel form-panel">
      <div className="panel-title"><div><small className="eyebrow">{form.id ? 'Edit entry' : 'New entry'}</small><h2>{form.id ? form.title : 'Add a project'}</h2></div><button className="icon-button" onClick={() => setForm(null)} aria-label="Close form">×</button></div>
      <form onSubmit={save} className="form-grid">
        <Field label="Title" error={errors.title}><input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
        <Field label="Category" error={errors.category}><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}><option>Short Video</option><option>Documentary</option><option>Graphics</option></select></Field>
        <Field label="YouTube URL" error={errors.youtubeUrl} hint="Watch, youtu.be, Shorts, and embed links are accepted."><input type="url" required value={form.youtubeUrl} onChange={(e) => setForm({ ...form, youtubeUrl: e.target.value })} /></Field>
        <Field label="Sort order"><input type="number" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} /></Field>
        <Field label="Description"><textarea rows="5" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
        <div className="field"><span>Custom thumbnail</span><div className="upload-row"><input readOnly value={form.customThumbnail} placeholder="Default: YouTube thumbnail" /><div className="upload-actions"><label className="upload-button">Upload<input type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} /></label>{form.customThumbnail && <button type="button" className="secondary" onClick={() => setForm({ ...form, customThumbnail: '' })}>Clear</button>}</div></div>{errors.customThumbnail && <em>{errors.customThumbnail}</em>}</div>
        <Field label="Tools" hint="Comma-separated"><input value={form.tools} onChange={(e) => setForm({ ...form, tools: e.target.value })} /></Field>
        <Field label="Credits"><textarea rows="3" value={form.credits} onChange={(e) => setForm({ ...form, credits: e.target.value })} /></Field>
        <label className="check"><input type="checkbox" checked={form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })} /><span>Feature on home page</span></label>
        <div className="form-actions"><button type="button" className="secondary" onClick={() => setForm(null)}>Cancel</button><button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save project'}</button></div>
      </form>
    </section>}
    <section className="list-panel">
      {!items.length ? <Empty>No projects yet. Add the first one.</Empty> : items.map((item) => <article className="content-row" key={item.id}>
        <img src={item.thumbnailUrl} alt="" /><div className="row-copy"><div><span className="pill">{item.category}</span>{item.featured && <span className="pill muted">Featured</span>}</div><h3>{item.title}</h3><small>/{item.slug} · order {item.sortOrder}</small></div>
        <div className="row-actions"><button className="secondary" onClick={() => edit(item)}>Edit</button><button className="danger" onClick={() => remove(item)}>Delete</button></div>
      </article>)}
    </section>
  </>
}
