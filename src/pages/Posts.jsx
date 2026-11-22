import { useEffect, useState } from 'react'
import { useAuth } from '../AuthContext'
import { adminApi } from '../api'
import { Empty, Field, Notice, PageHeader, uploadImage } from '../components'

const blank = { title: '', coverImage: '', body: '', published: false }

export default function Posts() {
  const { session } = useAuth()
  const [items, setItems] = useState([])
  const [form, setForm] = useState(null)
  const [errors, setErrors] = useState({})
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const load = () => adminApi('/posts', session.csrfToken).then(setItems)
  useEffect(() => { load() }, [])
  async function save(event) {
    event.preventDefault(); setBusy(true); setErrors({}); setNotice('')
    try {
      await adminApi(`/posts${form.id ? `/${form.id}` : ''}`, session.csrfToken, { method: form.id ? 'PUT' : 'POST', body: form })
      await load(); setForm(null); setNotice('Post saved.')
    } catch (error) { setErrors(error.fields || {}); setNotice(error.message) } finally { setBusy(false) }
  }
  async function remove(item) {
    if (!window.confirm(`Delete “${item.title}”?`)) return
    await adminApi(`/posts/${item.id}`, session.csrfToken, { method: 'DELETE' }); await load(); setNotice('Post deleted.')
  }
  async function upload(event) {
    if (!event.target.files?.[0]) return
    setBusy(true)
    try { const image = await uploadImage(event.target.files[0], session.csrfToken); setForm({ ...form, coverImage: image.url }) }
    catch (error) { setNotice(error.message) } finally { setBusy(false) }
  }
  return <><PageHeader title="Blog & news" action={<button className="primary" onClick={() => { setForm({ ...blank }); setErrors({}) }}>Add post</button>} />
    <Notice type={Object.keys(errors).length ? 'error' : 'success'}>{notice}</Notice>
    {form && <section className="panel form-panel"><div className="panel-title"><div><small className="eyebrow">Story editor</small><h2>{form.id ? form.title : 'New post'}</h2></div><button className="icon-button" onClick={() => setForm(null)}>×</button></div>
      <form onSubmit={save} className="form-grid single">
        <Field label="Title" error={errors.title}><input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
        <div className="field"><span>Cover image</span><div className="upload-row"><input readOnly value={form.coverImage} /><div className="upload-actions"><label className="upload-button">Upload<input type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} /></label>{form.coverImage && <button type="button" className="secondary" onClick={() => setForm({ ...form, coverImage: '' })}>Clear</button>}</div></div>{errors.coverImage && <em>{errors.coverImage}</em>}</div>
        <Field label="Body" error={errors.body} hint="Plain text. Blank lines become paragraphs on the public site."><textarea rows="14" required value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} /></Field>
        <label className="check"><input type="checkbox" checked={form.published} onChange={(e) => setForm({ ...form, published: e.target.checked })} /><span>Published</span></label>
        <div className="form-actions"><button type="button" className="secondary" onClick={() => setForm(null)}>Cancel</button><button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save post'}</button></div>
      </form>
    </section>}
    <section className="list-panel">{!items.length ? <Empty>No posts yet.</Empty> : items.map((item) => <article className="content-row no-image" key={item.id}>
      <div className="row-copy"><span className={`pill ${item.published ? '' : 'muted'}`}>{item.published ? 'Published' : 'Draft'}</span><h3>{item.title}</h3><small>/{item.slug}{item.publishedAt ? ` · ${new Date(item.publishedAt).toLocaleDateString()}` : ''}</small></div>
      <div className="row-actions"><button className="secondary" onClick={() => { setForm({ ...item }); setErrors({}) }}>Edit</button><button className="danger" onClick={() => remove(item)}>Delete</button></div>
    </article>)}</section>
  </>
}
