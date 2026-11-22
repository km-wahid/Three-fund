import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import { adminApi } from '../api'
import { Empty, Notice, PageHeader } from '../components'

export default function Messages() {
  const { session } = useAuth()
  const { refreshUnread } = useOutletContext()
  const [items, setItems] = useState([])
  const [selected, setSelected] = useState(null)
  const [notice, setNotice] = useState('')
  const load = () => adminApi('/messages', session.csrfToken).then(setItems)
  useEffect(() => { load() }, [])
  async function open(item) {
    setSelected(item)
    if (!item.isRead) {
      const updated = await adminApi(`/messages/${item.id}`, session.csrfToken, { method: 'PATCH', body: { isRead: true } })
      setItems((current) => current.map((entry) => entry.id === item.id ? updated : entry)); setSelected(updated); refreshUnread()
    }
  }
  async function remove(item) {
    if (!window.confirm(`Delete the message from ${item.name}?`)) return
    await adminApi(`/messages/${item.id}`, session.csrfToken, { method: 'DELETE' }); setSelected(null); await load(); refreshUnread(); setNotice('Message deleted.')
  }
  return <><PageHeader title="Inbox" /><Notice>{notice}</Notice><div className="inbox-layout">
    <section className="message-list">{!items.length ? <Empty>Your inbox is clear.</Empty> : items.map((item) => <button className={`message-item ${item.isRead ? '' : 'unread'} ${selected?.id === item.id ? 'selected' : ''}`} key={item.id} onClick={() => open(item)}><span className="unread-dot" /><div><strong>{item.name}</strong><span>{item.projectType}</span><small>{new Date(item.createdAt).toLocaleDateString()}</small></div></button>)}</section>
    <section className="panel message-detail">{selected ? <><div className="panel-title"><div><small className="eyebrow">{selected.projectType}</small><h2>{selected.name}</h2><a href={`mailto:${selected.email}`}>{selected.email}</a></div><button className="danger" onClick={() => remove(selected)}>Delete</button></div><p className="message-body">{selected.message}</p><small>Received {new Date(selected.createdAt).toLocaleString()}</small></> : <Empty>Select a message to read it.</Empty>}</section>
  </div></>
}
