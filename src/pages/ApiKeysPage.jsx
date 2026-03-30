import { useEffect, useState } from 'react'
import { Plus, Copy, Trash2, Key, Globe, CheckCircle, XCircle } from 'lucide-react'
import { format } from 'date-fns'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'

function generateApiKey() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  const random = Array.from(crypto.getRandomValues(new Uint8Array(40)))
    .map(b => chars[b % chars.length]).join('')
  return `sk_${random}`
}

async function hashKey(key) {
  const enc = new TextEncoder().encode(key)
  const buf = await crypto.subtle.digest('SHA-256', enc)
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('')
}

export default function ApiKeysPage() {
  const { user } = useAuth()
  const toast = useToast()
  const [keys, setKeys] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [newKeyData, setNewKeyData] = useState(null) // revealed once after creation
  const [form, setForm] = useState({ name: '', website_url: '' })
  const [creating, setCreating] = useState(false)
  const [selectedKey, setSelectedKey] = useState(null) // for embed code preview

  useEffect(() => { fetchKeys() }, [user])

  async function fetchKeys() {
    const { data } = await supabase
      .from('api_keys')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
    setKeys(data || [])
    setLoading(false)
  }

  async function createKey() {
    if (!form.name.trim()) return
    setCreating(true)

    const rawKey = generateApiKey()
    const hash = await hashKey(rawKey)
    const prefix = rawKey.slice(0, 12) + '…'

    const { data, error } = await supabase
      .from('api_keys')
      .insert({
        user_id: user.id,
        name: form.name.trim(),
        website_url: form.website_url.trim() || null,
        key_hash: hash,
        key_prefix: prefix,
      })
      .select()
      .single()

    if (error) {
      toast('Failed to create key', 'error')
    } else {
      setKeys(prev => [{ ...data }, ...prev])
      setNewKeyData({ ...data, raw: rawKey })
      setForm({ name: '', website_url: '' })
      setShowModal(false)
    }
    setCreating(false)
  }

  async function revokeKey(id) {
    if (!confirm('Revoke this API key? Any widgets using it will stop working.')) return
    const { error } = await supabase
      .from('api_keys')
      .update({ is_active: false })
      .eq('id', id)
    if (!error) {
      setKeys(prev => prev.map(k => k.id === id ? { ...k, is_active: false } : k))
      toast('Key revoked', 'success')
    }
  }

  async function deleteKey(id) {
    if (!confirm('Permanently delete this API key?')) return
    await supabase.from('api_keys').delete().eq('id', id)
    setKeys(prev => prev.filter(k => k.id !== id))
    toast('Key deleted', 'success')
  }

  function copyToClipboard(text) {
    navigator.clipboard.writeText(text)
    toast('Copied to clipboard!', 'success')
  }

  function getEmbedCode(apiKey) {
    return `<!-- BookEase Booking Widget -->
<div id="bookease-widget"></div>
<script src="https://yourdomain.com/widget.js"
  data-api-key="${apiKey.key_prefix}"
  data-container="bookease-widget">
</script>`
  }

  if (loading) return <div className="loading">Loading…</div>

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">API Keys</h1>
        <p className="page-subtitle">Each key powers a booking widget on a specific website.</p>
      </div>

      {/* Newly created key - show once */}
      {newKeyData && (
        <div className="card" style={{ marginBottom: 20, borderColor: 'rgba(200,245,100,0.3)' }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <CheckCircle size={18} color="var(--accent)" style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 500, marginBottom: 4 }}>
                API key created — copy it now, it won't be shown again.
              </div>
              <div className="key-display">
                <span style={{ flex: 1 }}>{newKeyData.raw}</span>
                <button onClick={() => copyToClipboard(newKeyData.raw)} className="btn btn-ghost btn-sm">
                  <Copy size={13} />
                </button>
              </div>
              <button onClick={() => setNewKeyData(null)} className="btn btn-ghost btn-sm">
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Keys list */}
      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Your API keys</div>
            <div className="card-subtitle">{keys.length} key{keys.length !== 1 ? 's' : ''}</div>
          </div>
          <button className="btn btn-primary btn-sm" onClick={() => setShowModal(true)}>
            <Plus size={14} /> New key
          </button>
        </div>

        {keys.length === 0 ? (
          <div className="empty-state">
            <Key size={32} strokeWidth={1} />
            <h3>No API keys yet</h3>
            <p>Create a key to embed your booking widget on any website.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Key</th>
                  <th>Website</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {keys.map(k => (
                  <tr key={k.id}>
                    <td style={{ fontWeight: 500 }}>{k.name}</td>
                    <td>
                      <code style={{ fontSize: '0.8rem', color: 'var(--text2)' }}>{k.key_prefix}</code>
                    </td>
                    <td>
                      {k.website_url
                        ? <span style={{ color: 'var(--text2)', fontSize: '0.85rem' }}>
                            <Globe size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                            {k.website_url}
                          </span>
                        : <span style={{ color: 'var(--text3)' }}>—</span>
                      }
                    </td>
                    <td>
                      {k.is_active
                        ? <span className="badge badge-green"><CheckCircle size={11} /> Active</span>
                        : <span className="badge badge-red"><XCircle size={11} /> Revoked</span>
                      }
                    </td>
                    <td style={{ color: 'var(--text3)', fontSize: '0.8rem' }}>
                      {format(new Date(k.created_at), 'MMM d, yyyy')}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => setSelectedKey(selectedKey?.id === k.id ? null : k)}
                        >
                          Embed code
                        </button>
                        {k.is_active && (
                          <button className="btn btn-ghost btn-sm" onClick={() => revokeKey(k.id)}>
                            Revoke
                          </button>
                        )}
                        <button className="btn btn-danger btn-sm" onClick={() => deleteKey(k.id)}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Embed code panel */}
      {selectedKey && (
        <div className="card" style={{ marginTop: 20 }}>
          <div className="card-header">
            <div>
              <div className="card-title">Embed code — {selectedKey.name}</div>
              <div className="card-subtitle">Paste this into any website's HTML</div>
            </div>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => copyToClipboard(getEmbedCode(selectedKey))}
            >
              <Copy size={13} /> Copy
            </button>
          </div>
          <pre className="code-block">{getEmbedCode(selectedKey)}</pre>
          <p style={{ marginTop: 12, fontSize: '0.8rem', color: 'var(--text3)' }}>
            Replace <code>yourdomain.com</code> with where you host this app. The widget will load your calendar directly on any site using this key.
          </p>
        </div>
      )}

      {/* Create key modal */}
      {showModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowModal(false)}>
          <div className="modal">
            <h2 className="modal-title">Create API key</h2>
            <p className="modal-sub">Name your key so you know which site it's for.</p>

            <div className="field">
              <label>Key name</label>
              <input
                className="input"
                type="text"
                placeholder="e.g. My Portfolio, Client Site A"
                value={form.name}
                onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                autoFocus
              />
            </div>
            <div className="field">
              <label>Website URL (optional)</label>
              <input
                className="input"
                type="url"
                placeholder="https://mysite.com"
                value={form.website_url}
                onChange={e => setForm(p => ({ ...p, website_url: e.target.value }))}
              />
              <span className="input-hint">Used to identify which site is using this key.</span>
            </div>

            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={createKey} disabled={creating || !form.name.trim()}>
                {creating ? 'Creating…' : 'Create key'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
