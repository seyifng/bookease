import { useEffect, useState } from 'react'
import { Calendar, XCircle, CheckCircle, Clock, Search } from 'lucide-react'
import { format, isAfter, isBefore } from 'date-fns'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'

export default function BookingsPage() {
  const { user, profile } = useAuth()
  const toast = useToast()
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('upcoming') // 'upcoming' | 'past' | 'all'
  const [search, setSearch] = useState('')

  useEffect(() => { fetchBookings() }, [user])

  async function fetchBookings() {
    const { data } = await supabase
      .from('bookings')
      .select('*, api_keys(name)')
      .eq('user_id', user.id)
      .order('start_time', { ascending: false })
    setBookings(data || [])
    setLoading(false)
  }

  async function cancelBooking(id) {
    if (!confirm('Cancel this booking? The guest will not be automatically notified.')) return
    const { error } = await supabase
      .from('bookings')
      .update({ status: 'cancelled' })
      .eq('id', id)
    if (!error) {
      setBookings(prev => prev.map(b => b.id === id ? { ...b, status: 'cancelled' } : b))
      toast('Booking cancelled', 'success')
    }
  }

  const now = new Date()
  const filtered = bookings
    .filter(b => {
      if (filter === 'upcoming') return isAfter(new Date(b.start_time), now) && b.status === 'confirmed'
      if (filter === 'past') return isBefore(new Date(b.end_time), now) || b.status !== 'confirmed'
      return true
    })
    .filter(b => {
      if (!search) return true
      const q = search.toLowerCase()
      return b.guest_name.toLowerCase().includes(q) || b.guest_email.toLowerCase().includes(q)
    })

  if (loading) return <div className="loading">Loading…</div>

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">Bookings</h1>
        <p className="page-subtitle">All your scheduled meetings in one place.</p>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20, alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 4, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: 4 }}>
          {['upcoming', 'past', 'all'].map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`btn btn-sm ${filter === f ? 'btn-primary' : 'btn-ghost'}`}
              style={{ textTransform: 'capitalize' }}
            >
              {f}
            </button>
          ))}
        </div>
        <div style={{ position: 'relative', flex: 1, minWidth: 180, maxWidth: 280 }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input
            className="input"
            style={{ paddingLeft: 32 }}
            placeholder="Search guest name or email…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Bookings table */}
      <div className="card">
        {filtered.length === 0 ? (
          <div className="empty-state">
            <Calendar size={32} strokeWidth={1} />
            <h3>No bookings {filter !== 'all' ? `(${filter})` : ''}</h3>
            <p>
              {filter === 'upcoming'
                ? 'No upcoming meetings scheduled.'
                : 'No bookings match your filter.'}
            </p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Guest</th>
                  <th>Date & time</th>
                  <th>Notes</th>
                  <th>Source</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(b => (
                  <tr key={b.id}>
                    <td>
                      <div style={{ fontWeight: 500 }}>{b.guest_name}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text3)' }}>{b.guest_email}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{format(new Date(b.start_time), 'MMM d, yyyy')}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Clock size={11} />
                        {format(new Date(b.start_time), 'h:mm a')} — {format(new Date(b.end_time), 'h:mm a')}
                      </div>
                    </td>
                    <td style={{ color: 'var(--text2)', fontSize: '0.85rem', maxWidth: 200 }}>
                      <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {b.guest_notes || '—'}
                      </div>
                    </td>
                    <td>
                      {b.api_keys?.name
                        ? <span className="badge badge-green">{b.api_keys.name}</span>
                        : <span className="badge badge-gray">Direct</span>
                      }
                    </td>
                    <td>
                      {b.status === 'confirmed' && (
                        <span className="badge badge-green"><CheckCircle size={11} /> Confirmed</span>
                      )}
                      {b.status === 'cancelled' && (
                        <span className="badge badge-red"><XCircle size={11} /> Cancelled</span>
                      )}
                      {b.status === 'completed' && (
                        <span className="badge badge-gray">Completed</span>
                      )}
                    </td>
                    <td>
                      {b.status === 'confirmed' && isAfter(new Date(b.start_time), now) && (
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => cancelBooking(b.id)}
                        >
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
