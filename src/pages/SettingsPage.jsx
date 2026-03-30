import { useState } from 'react'
import { Save, Globe, Link } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'

const TIMEZONES = [
  'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles',
  'America/Toronto', 'Europe/London', 'Europe/Paris', 'Europe/Berlin',
  'Asia/Tokyo', 'Asia/Singapore', 'Australia/Sydney', 'Pacific/Auckland',
]

export default function SettingsPage() {
  const { profile, updateProfile } = useAuth()
  const toast = useToast()
  const [form, setForm] = useState({
    full_name: profile?.full_name || '',
    timezone: profile?.timezone || 'America/New_York',
    meeting_link: profile?.meeting_link || '',
  })
  const [saving, setSaving] = useState(false)

  async function save() {
    setSaving(true)
    const { error } = await updateProfile(form)
    setSaving(false)
    if (error) toast('Failed to save settings', 'error')
    else toast('Settings saved!', 'success')
  }

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">Settings</h1>
        <p className="page-subtitle">Manage your profile and booking preferences.</p>
      </div>

      <div className="card" style={{ maxWidth: 560 }}>
        <div className="card-header">
          <div className="card-title">Profile</div>
        </div>

        <div className="field">
          <label>Full name</label>
          <input
            className="input"
            value={form.full_name}
            onChange={e => setForm(p => ({ ...p, full_name: e.target.value }))}
          />
        </div>

        <div className="field">
          <label>Email</label>
          <input
            className="input"
            value={profile?.email || ''}
            disabled
            style={{ opacity: 0.5 }}
          />
          <span className="input-hint">Email cannot be changed here.</span>
        </div>

        <div className="field">
          <label>Timezone</label>
          <select
            className="input"
            value={form.timezone}
            onChange={e => setForm(p => ({ ...p, timezone: e.target.value }))}
          >
            {TIMEZONES.map(tz => (
              <option key={tz} value={tz}>{tz.replace('_', ' ')}</option>
            ))}
          </select>
          <span className="input-hint">
            <Globe size={11} style={{ verticalAlign: 'middle' }} /> Your availability slots will be interpreted in this timezone.
          </span>
        </div>

        <div className="divider" />

        <div className="card-title" style={{ marginBottom: 16 }}>Booking details</div>

        <div className="field">
          <label>Video call link (optional)</label>
          <input
            className="input"
            type="url"
            placeholder="https://meet.google.com/xxx-xxx"
            value={form.meeting_link}
            onChange={e => setForm(p => ({ ...p, meeting_link: e.target.value }))}
          />
          <span className="input-hint">
            <Link size={11} style={{ verticalAlign: 'middle' }} /> Added to every confirmation email automatically.
          </span>
        </div>

        <div className="field">
          <label>Your booking page URL</label>
          <div className="key-display" style={{ fontSize: '0.8rem' }}>
            https://yourdomain.com/book/{profile?.booking_page_slug}
          </div>
          <span className="input-hint">Share this link for direct bookings — no API key needed.</span>
        </div>

        <button className="btn btn-primary" onClick={save} disabled={saving}>
          <Save size={14} />
          {saving ? 'Saving…' : 'Save settings'}
        </button>
      </div>
    </div>
  )
}
