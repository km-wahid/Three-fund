import { extraSiteCopy, typographyFields } from '../../shared/site-copy.js'
import { defaultHeroLabels, defaultHeroLabelSize, heroLabelMinSize, heroLabelMaxSize, heroLabelMaxLength } from '../../shared/hero-labels.js'
import { mediaArchives } from '../../shared/media-archives'
import { useEffect, useState } from 'react'
import { useAuth } from '../AuthContext'
import { adminApi } from '../api'
import { Field, Notice, PageHeader, uploadImage } from '../components'
import { WanderingEyes } from '../WanderingEyes'

const fontChoices = ['Manrope', 'Inter', 'DM Sans', 'Space Grotesk', 'Playfair Display']

export default function Settings() {
  const { session } = useAuth()
  const [form, setForm] = useState(null)
  const [notice, setNotice] = useState('')
  const [noticeType, setNoticeType] = useState('success')
  const [busy, setBusy] = useState(false)
  const [archiveName, setArchiveName] = useState('')
  const [archiveParent, setArchiveParent] = useState('')
  const [editingArchive, setEditingArchive] = useState('')
  const [textSizeKey, setTextSizeKey] = useState('heroHeadline')
  useEffect(() => { adminApi('/settings', session.csrfToken).then(setForm).catch((error) => { setNoticeType('error'); setNotice(error.message) }) }, [session.csrfToken])
  if (!form) return <div className="center-screen"><WanderingEyes label="Loading settings…" /><span aria-hidden="true">Loading settings…</span></div>
  const heroLabels = form.heroLabels ?? defaultHeroLabels
  const textSize = form.textSizes?.[textSizeKey]
  const selectedCopy = form[textSizeKey]
  const previewText = typeof selectedCopy === 'string' && selectedCopy.trim()
    ? selectedCopy : typographyFields[textSizeKey]
  const previewSize = (key) => form.textSizes?.[key] ? { fontSize: `${form.textSizes[key] / 2}px` } : undefined
  const heroLabelSize = form.heroLabelSize ?? defaultHeroLabelSize
  const archiveGroups = Object.keys(form.archiveTaxonomy || mediaArchives)
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const setNested = (group, key, value) => setForm((current) => ({ ...current, [group]: { ...current[group], [key]: value } }))
  const setArray = (key, index, field, value) => setForm((current) => ({ ...current, [key]: current[key].map((item, itemIndex) => itemIndex === index ? { ...item, [field]: value } : item) }))
  async function save(event) {
    event.preventDefault(); setBusy(true); setNotice('')
    try { setForm(await adminApi('/settings', session.csrfToken, { method: 'PUT', body: form })); setNoticeType('success'); setNotice('Site settings saved.') }
    catch (error) {
      const details = Object.entries(error.fields || {}).map(([field, message]) => `${field.replaceAll('.', ' ')}: ${message}`).join(' · ')
      setNoticeType('error'); setNotice(details || error.message); window.scrollTo({ top: 0, behavior: 'smooth' })
    } finally { setBusy(false) }
  }
  async function changeArchiveCategory(method, current = '') {
    if (busy || (method !== 'DELETE' && !archiveName.trim())) return
    if (method === 'DELETE' && !window.confirm(`Delete “${current}” from Media Archives?`)) return
    setBusy(true)
    setNotice('')
    try {
      const path = '/settings/archive-categories' + (current ? `/${encodeURIComponent(current)}` : '')
      const name = archiveName.trim().replace(/\s+/g, ' ')
      const archiveTaxonomy = await adminApi(path, session.csrfToken, {
        method,
        body: method === 'DELETE' ? undefined : { name, parent: archiveParent },
      })
      setForm((previous) => {
        const archiveCovers = Object.fromEntries(archiveGroups
          .filter((group) => group !== current || method !== 'DELETE')
          .map((group) => [group === current ? name : group, previous.archiveCovers?.[group] || '']))
        return { ...previous, archiveTaxonomy, archiveCovers }
      })
      setArchiveName('')
      setArchiveParent('')
      setEditingArchive('')
      setNoticeType('success')
      setNotice(method === 'DELETE' ? 'Category deleted.' : method === 'PUT' ? 'Category renamed.' : 'Category created.')
    } catch (error) {
      setNoticeType('error')
      setNotice(error.message)
    } finally {
      setBusy(false)
    }
  }
  function categoryActions(name) {
    return <span className="row-actions">
      <button type="button" className="secondary compact" disabled={busy} aria-label={`Rename ${name}`} onClick={() => {
        setEditingArchive(name)
        setArchiveName(name)
        document.getElementById('archive-category-name')?.focus()
      }}>Rename</button>
      <button type="button" className="danger compact" disabled={busy} aria-label={`Delete ${name}`} onClick={() => changeArchiveCategory('DELETE', name)}>Delete</button>
    </span>
  }

  async function upload(key, file, append = false, nestedKey) {
    if (!file || busy) return
    setBusy(true)
    setNotice('')
    try {
      const image = await uploadImage(file, session.csrfToken)
      if (nestedKey) setNested(key, nestedKey, image.url)
      else if (append) set(key, [...form[key], image.url])
      else set(key, image.url)
      setNoticeType('success')
      setNotice('Image uploaded. Choose Save settings to publish it.')
    } catch (error) {
      setNoticeType('error')
      setNotice(error.message)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } finally {
      setBusy(false)
    }
  }
  return <><PageHeader title="Site settings" />
    <Notice type={noticeType}>{notice}</Notice>
    <form className="settings-layout" onSubmit={save}>
      <div className="settings-form">
        <SettingsSection title="Identity" intro="The name and marks used across the site.">
          <Field label="Site name"><input value={form.siteName} onChange={(e) => set('siteName', e.target.value)} /></Field>
          <ImageField label="Logo" value={form.logo} onChange={(value) => set('logo', value)} onUpload={(file) => upload('logo', file)} />
          <ImageField label="Favicon" value={form.favicon} onChange={(value) => set('favicon', value)} onUpload={(file) => upload('favicon', file)} />
        </SettingsSection>
        <SettingsSection title="Hero" intro="The first message visitors will see.">
          {defaultHeroLabels.map((_, index) => (
            <Field key={index} label={`Role label ${index + 1}`} hint="Leave blank to hide">
              <input maxLength={heroLabelMaxLength} value={heroLabels[index] || ''} onChange={(event) => {
                const value = event.target.value
                set('heroLabels', defaultHeroLabels.map((_, slot) => slot === index ? value : heroLabels[slot] || ''))
              }} />
            </Field>
          ))}
          <Field label="Role label size" hint={`${heroLabelSize} px on desktop. Scales down on smaller screens.`}>
            <input type="range" min={heroLabelMinSize} max={heroLabelMaxSize} value={heroLabelSize} onChange={(event) => set('heroLabelSize', Number(event.target.value))} />
          </Field>
          <Field label="Headline"><textarea rows="3" value={form.heroHeadline} onChange={(e) => set('heroHeadline', e.target.value)} /></Field>
          <Field label="Subtitle"><textarea rows="3" value={form.heroSubtitle} onChange={(e) => set('heroSubtitle', e.target.value)} /></Field>
          <ImageField label="Hero image" value={form.heroImage || ''} onChange={(value) => set('heroImage', value)} onUpload={(file) => upload('heroImage', file)} />
          <Field label="Background video URL" hint="Direct HTTPS MP4 URL used below the hero."><input type="url" value={form.backgroundVideoUrl || ''} onChange={(e) => set('backgroundVideoUrl', e.target.value)} /></Field>
          <div className="split"><Field label="Primary button"><input value={form.primaryButtonLabel} onChange={(e) => set('primaryButtonLabel', e.target.value)} /></Field><Field label="Secondary button"><input value={form.secondaryButtonLabel} onChange={(e) => set('secondaryButtonLabel', e.target.value)} /></Field></div>
        </SettingsSection>
        <SettingsSection title="Page copy" intro="Headings and supporting copy used across the public pages.">
          <Field label="Home services heading"><input value={form.homeServicesTitle || ''} onChange={(e) => set('homeServicesTitle', e.target.value)} /></Field>
          <Field label="Home services introduction"><textarea rows="3" value={form.homeServicesIntro || ''} onChange={(e) => set('homeServicesIntro', e.target.value)} /></Field>
          <Field label="About page title"><input value={form.aboutPageTitle || ''} onChange={(e) => set('aboutPageTitle', e.target.value)} /></Field>
          <Field label="About page introduction"><input value={form.aboutPageIntro || ''} onChange={(e) => set('aboutPageIntro', e.target.value)} /></Field>
          <Field label="About story heading"><input value={form.aboutStoryTitle || ''} onChange={(e) => set('aboutStoryTitle', e.target.value)} /></Field>
          <Field label="About final heading"><textarea rows="2" value={form.aboutFinaleTitle || ''} onChange={(e) => set('aboutFinaleTitle', e.target.value)} /></Field>
          <Field label="About final text"><textarea rows="3" value={form.aboutFinaleText || ''} onChange={(e) => set('aboutFinaleText', e.target.value)} /></Field>
          <div className="split"><Field label="Media Archives title"><input value={form.portfolioTitle || ''} onChange={(e) => set('portfolioTitle', e.target.value)} /></Field><Field label="Blog title"><input value={form.blogTitle || ''} onChange={(e) => set('blogTitle', e.target.value)} /></Field></div>
          <Field label="Contact heading"><input value={form.contactHeadline || ''} onChange={(e) => set('contactHeadline', e.target.value)} /></Field>
          <Field label="Contact introduction"><textarea rows="3" value={form.contactIntro || ''} onChange={(e) => set('contactIntro', e.target.value)} /></Field>
          <Field label="Contact project types" hint="One option per line"><textarea rows="5" value={(form.contactProjectTypes || []).join('\n')} onChange={(e) => set('contactProjectTypes', e.target.value.split('\n'))} /></Field>
          <div className="split"><Field label="Footer kicker"><input value={form.footerKicker || ''} onChange={(e) => set('footerKicker', e.target.value)} /></Field><Field label="Footer heading"><input value={form.footerHeadline || ''} onChange={(e) => set('footerHeadline', e.target.value)} /></Field></div>
        </SettingsSection>
        <SettingsSection title="Section labels and links" intro="Edit the smaller headings and link text across the public site.">
          {Object.entries(extraSiteCopy).map(([key, text]) => (
            <Field key={key} label={typographyFields[key]}>
              <input value={form[key] ?? text} maxLength={500} onChange={(event) => set(key, event.target.value)} />
            </Field>
          ))}
        </SettingsSection>
        <SettingsSection title="Text sizes" intro="Choose the text to resize. The value is the maximum desktop size. Smaller screens scale down automatically.">
          <div className="split">
            <Field label="Text to resize">
              <select value={textSizeKey} onChange={(event) => setTextSizeKey(event.target.value)}>
                {Object.entries(typographyFields).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </Field>
            <Field label="Font size (px)" hint="12–120 px. Leave blank to use the theme size.">
              <input type="number" min="12" max="120" step="1" placeholder="Theme size" value={textSize ?? ''} onChange={(event) => {
                const textSizes = { ...form.textSizes }
                if (event.target.value === '') delete textSizes[textSizeKey]
                else textSizes[textSizeKey] = Number(event.target.value)
                set('textSizes', textSizes)
              }} />
            </Field>
          </div>
          <div className="text-size-preview">
            <small>Desktop size preview{Number.isInteger(textSize) ? ` · ${textSize} px` : ' · Theme default'}</small>
            <p style={{ fontSize: Number.isInteger(textSize) && textSize >= 12 && textSize <= 120 ? `${textSize}px` : undefined }}>{previewText}</p>
          </div>
        </SettingsSection>
        <SettingsSection title="Media Archives categories" intro="Add or rename categories and subcategories. Move any assigned projects and remove subcategories before deleting a category.">
          <div className="split">
            <Field label={editingArchive ? `Rename ${editingArchive}` : "Name"}><input id="archive-category-name" value={archiveName} maxLength={40} onChange={(event) => setArchiveName(event.target.value)} onKeyDown={(event) => {
              if (event.key === 'Enter') { event.preventDefault(); changeArchiveCategory(editingArchive ? 'PUT' : 'POST', editingArchive) }
            }} /></Field>
            <Field label="Parent category"><select disabled={Boolean(editingArchive)} value={archiveParent} onChange={(event) => setArchiveParent(event.target.value)}>
              <option value="">None (top-level category)</option>
              {archiveGroups.map((name) => <option key={name}>{name}</option>)}
            </select></Field>
          </div>
          <button type="button" className="secondary" disabled={busy || !archiveName.trim()} onClick={() => changeArchiveCategory(editingArchive ? 'PUT' : 'POST', editingArchive)}>{editingArchive ? 'Save name' : archiveParent ? 'Add subcategory' : 'Add category'}</button>
          {editingArchive && <button type="button" className="secondary" onClick={() => { setEditingArchive(''); setArchiveName('') }}>Cancel rename</button>}
          <ul className="archive-category-list">
            {archiveGroups.map((name) => <li key={name}><strong>{name}</strong> {categoryActions(name)}{(form.archiveTaxonomy || mediaArchives)[name].length > 0 && <ul>{(form.archiveTaxonomy || mediaArchives)[name].map((child) => <li key={child}>{child} {categoryActions(child)}</li>)}</ul>}</li>)}
          </ul>
        </SettingsSection>
        <SettingsSection title="Media Archives covers" intro="Upload a cover for each category card. Without a cover, the card uses a project thumbnail when available.">
          {archiveGroups.map((group) => <ImageField key={group} label={group} value={form.archiveCovers?.[group] || ''} onChange={(value) => setNested('archiveCovers', group, value)} onUpload={(file) => upload('archiveCovers', file, false, group)} />)}
        </SettingsSection>
        <SettingsSection title="Visual system" intro="A small set of choices keeps the site coherent.">
          <div className="color-grid"><ColorField label="Accent" value={form.accentColor} onChange={(value) => set('accentColor', value)} /><ColorField label="Background" value={form.backgroundColor} onChange={(value) => set('backgroundColor', value)} /><ColorField label="Text" value={form.textColor} onChange={(value) => set('textColor', value)} /></div>
          <div className="color-grid">
            <ColorField label="Header background" value={form.headerColor} fallback={form.backgroundColor} onChange={(value) => set('headerColor', value)} />
            <ColorField label="Footer background" value={form.footerColor} fallback="#1c1013" onChange={(value) => set('footerColor', value)} />
            <ColorField label="Header icons" value={form.iconColor} fallback={form.accentColor} onChange={(value) => set('iconColor', value)} />
          </div>
          <small>Leave these colors blank to use the theme defaults. Uploaded logos and favicons keep their original colors.</small>
          <div className="split"><Field label="Font"><select value={form.font} onChange={(e) => set('font', e.target.value)}>{fontChoices.map((font) => <option key={font}>{font}</option>)}</select></Field><Field label="Background mode"><select value={form.backgroundMode} onChange={(e) => set('backgroundMode', e.target.value)}><option value="solid">Solid color</option><option value="gradient">Gradient orbs</option><option value="spotlight">Red spotlight</option><option value="grid">Cinematic grid</option><option value="collage">Image collage</option></select></Field></div>
          <label className="check"><input type="checkbox" checked={form.animationsEnabled} onChange={(e) => set('animationsEnabled', e.target.checked)} /><span>Enable animation</span></label>
          <div className="field"><span>Collage images</span><div className="image-chips">{form.collageImages.map((url, index) => <div className="image-chip" key={`${url}-${index}`}><img src={url} alt="" /><button type="button" onClick={() => set('collageImages', form.collageImages.filter((_, i) => i !== index))} aria-label="Remove image">×</button></div>)}<label className="add-image">+ Add<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => upload('collageImages', e.target.files?.[0], true)} /></label></div></div>
        </SettingsSection>
        <Repeatable title="Services" items={form.services} fields={[['title', 'Title'], ['description', 'Description']]} onChange={(index, field, value) => setArray('services', index, field, value)} onAdd={() => set('services', [...form.services, { title: '', description: '' }])} onRemove={(index) => set('services', form.services.filter((_, i) => i !== index))} />
        <Repeatable title="Stats" items={form.stats} fields={[['label', 'Label'], ['value', 'Value', 'number'], ['suffix', 'Suffix']]} onChange={(index, field, value) => setArray('stats', index, field, value)} onAdd={() => set('stats', [...form.stats, { label: '', value: 0, suffix: '' }])} onRemove={(index) => set('stats', form.stats.filter((_, i) => i !== index))} />
        <SettingsSection title="About & contact" intro="Personal copy and destinations shown throughout the public site.">
          <Field label="About text"><textarea rows="8" value={form.aboutText} onChange={(e) => set('aboutText', e.target.value)} /></Field>
          <ImageField label="About photo" value={form.aboutPhoto} onChange={(value) => set('aboutPhoto', value)} onUpload={(file) => upload('aboutPhoto', file)} />
          <Field label="Contact email"><input type="email" required value={form.contactEmail} onChange={(e) => set('contactEmail', e.target.value)} /></Field>
          <div className="split"><Field label="Facebook"><input type="url" placeholder="https://facebook.com/…" value={form.socialLinks.facebook || ''} onChange={(e) => setNested('socialLinks', 'facebook', e.target.value)} /></Field><Field label="Instagram"><input type="url" placeholder="https://instagram.com/…" value={form.socialLinks.instagram || ''} onChange={(e) => setNested('socialLinks', 'instagram', e.target.value)} /></Field></div>
          <div className="split"><Field label="LinkedIn"><input type="url" placeholder="https://linkedin.com/in/…" value={form.socialLinks.linkedin || ''} onChange={(e) => setNested('socialLinks', 'linkedin', e.target.value)} /></Field><Field label="YouTube"><input type="url" placeholder="https://youtube.com/…" value={form.socialLinks.youtube || ''} onChange={(e) => setNested('socialLinks', 'youtube', e.target.value)} /></Field></div>
        </SettingsSection>
        <div className="sticky-save"><span>Changes stay private until saved.</span><button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button></div>
      </div>
      <aside className="preview-wrap"><small className="eyebrow">Live preview</small><div className={`site-preview ${form.backgroundMode} ${form.animationsEnabled ? 'preview-motion' : ''}`} style={{ '--preview-bg': form.backgroundColor, '--preview-text': form.textColor, '--preview-accent': form.accentColor, fontFamily: `'${form.font}', sans-serif` }}>
        <div className="preview-grain" />{form.backgroundMode === 'collage' && <div className="preview-collage">{form.collageImages.slice(0, 3).map((image, index) => <img key={`${image}-${index}`} src={image} alt="" />)}</div>}<nav><strong>{form.siteName || 'Site name'}</strong><span>Work&nbsp;&nbsp; About&nbsp;&nbsp; Contact</span></nav><div className="preview-hero"><small style={{ fontSize: `${heroLabelSize * 0.75}px` }}>{heroLabels.filter(Boolean).join(' · ')}</small><h2 style={previewSize("heroHeadline")}>{form.heroHeadline || 'Your headline'}</h2><p style={previewSize("heroSubtitle")}>{form.heroSubtitle}</p><div><button type="button" style={previewSize("primaryButtonLabel")}>{form.primaryButtonLabel}</button><span style={previewSize("secondaryButtonLabel")}>{form.secondaryButtonLabel} →</span></div></div>
      </div></aside>
    </form>
  </>
}

function SettingsSection({ title, intro, children }) { return <section className="panel settings-section"><div className="section-heading"><h2>{title}</h2><p>{intro}</p></div>{children}</section> }
function ImageField({ label, value, onChange, onUpload }) { return <div className="field"><span>{label}</span><div className="upload-row"><input readOnly value={value} /><div className="upload-actions"><label className="upload-button">Upload<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; onUpload(file) }} /></label>{value && <button type="button" className="secondary" onClick={() => onChange('')}>Clear</button>}</div></div></div> }
function ColorField({ label, value = '', fallback, onChange }) { return <label className="field color-field"><span>{label}</span><div><input aria-label={label} type="color" value={/^#[0-9a-f]{6}$/i.test(value) ? value : fallback || '#000000'} onChange={(e) => onChange(e.target.value)} /><input aria-label={`${label} hex value`} required={!fallback} placeholder={fallback} pattern="#[0-9a-fA-F]{6}" title="Use a six-digit color such as #ff0000" value={value} onChange={(e) => onChange(e.target.value)} /></div></label> }
function Repeatable({ title, items, fields, onChange, onAdd, onRemove }) { return <SettingsSection title={title} intro={`Editable ${title.toLowerCase()} shown on the home page.`}>{items.map((item, index) => <div className="repeat-row" style={{ '--repeat-fields': fields.length }} key={index}>{fields.map(([field, label, type]) => <Field label={label} key={field}><input type={type || 'text'} value={item[field] ?? ''} onChange={(e) => onChange(index, field, e.target.value)} /></Field>)}<button type="button" className="danger compact" onClick={() => onRemove(index)}>Remove</button></div>)}<button type="button" className="secondary" onClick={onAdd}>+ Add {title.slice(0, -1).toLowerCase()}</button></SettingsSection> }
