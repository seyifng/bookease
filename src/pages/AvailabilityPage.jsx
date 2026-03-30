import { useEffect, useState } from 'react'
import { Save, Clock } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'

const DAYS = [
  { value: 0, label: 'Sunday' },
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
]

const DEFAULT_SLOTS = DAYS.map(d => ({
  day_of_week: d.value,
  start_time: '09:00',
  end_time: '17:00',
  is_active: d.value >= 1 && d.value <= 5, // Mon-Fri on by default
}))

export default function AvailabilityPage() {
  const { user, profile, updateProfile } = useAuth()
  const toast = useToast()
  const [slots, setSlots] = useState(DEFAULT_SLOTS)
  const [duration, setDuration] = useState(profile?.meeting_duration || 30)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    fetchAvailability()
  }, [user])

  async function fetchAvailability() {
    const { data } = await supabase
      .from('availability')
      .select('*')
      .eq('user_id', user.id)

    if (data && data.length > 0) {
      // Merge fetched data with defaults
      const merged = DEFAULT_SLOTS.map(def => {
        const found = data.find(d => d.day_of_week === def.day_of_week)
        return found || def
      })
      setSlots(merged)
    }
    setLoading(false)
  }

  function updateSlot(dayIndex, field, value) {
    setSlots(prev => prev.map((s, i) =>
      i === dayIndex ? { ...s, [field]: value } : s
    ))
  }

  async function saveAvailability() {
    setSaving(true)

    // Upsert all availability rows
    const rows = slots.map(s => ({
      user_id: user.id,
      day_of_week: s.day_of_week,
      start_time: s.start_time,
      end_time: s.end_time,
      is_active: s.is_active,
    }))

    const { error } = await supabase
      .from('availability')
      .upsert(rows, { onConflict: 'user_id,day_of_week' })

    if (!error) {
      await updateProfile({ meeting_duration: duration })
      toast('Availability saved!', 'success')
    } else {
      toast('Failed to save. Please try again.', 'error')
    }

    setSaving(false)
  }

  if (loading) return <div className="loading">Loading…</div>

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">Availability</h1>
        <p className="page-subtitle">Set your weekly schedule and meeting duration.</p>
      </div>

      {/* Meeting duration */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <div>
            <div className="card-title">Meeting duration</div>
            <div className="card-subtitle">How long is each booking slot?</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {[15, 30, 45, 60, 90].map(d => (
            <button
              key={d}
              onClick={() => setDuration(d)}
              className={`btn ${duration === d ? 'btn-primary' : 'btn-secondary'}`}
            >
              <Clock size={13} /> {d} min
            </button>
          ))}
        </div>
      </div>

      {/* Weekly schedule */}
      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Weekly schedule</div>
            <div className="card-subtitle">Toggle days on/off and set your hours</div>
          </div>
        </div>

        <div className="availability-grid">
          {DAYS.map((day, i) => (
            <div
              key={day.value}
              className="avail-row"
              style={{ opacity: slots[i].is_active ? 1 : 0.45 }}
            >
              {/* Toggle */}
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', minWidth: 0 }}>
                <input
                  type="checkbox"
                  checked={slots[i].is_active}
                  onChange={e => updateSlot(i, 'is_active', e.target.checked)}
                  style={{ accentColor: 'var(--accent)', width: 16, height: 16 }}
                />
                <span className="avail-day">{day.label}</span>
              </label>

              {/* Time range */}
              <div className="avail-times">
                <input
                  type="time"
                  className="input"
                  value={slots[i].start_time}
                  onChange={e => updateSlot(i, 'start_time', e.target.value)}
                  disabled={!slots[i].is_active}
                />
                <span style={{ color: 'var(--text3)' }}>to</span>
                <input
                  type="time"
                  className="input"
                  value={slots[i].end_time}
                  onChange={e => updateSlot(i, 'end_time', e.target.value)}
                  disabled={!slots[i].is_active}
                />
              </div>
            </div>
          ))}
        </div>

        <div style={{ marginTop: 24 }}>
          <button
            className="btn btn-primary"
            onClick={saveAvailability}
            disabled={saving}
          >
            <Save size={14} />
            {saving ? 'Saving…' : 'Save availability'}
          </button>
        </div>
      </div>
    </div>
  )
}
