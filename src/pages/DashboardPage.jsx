import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Calendar, Clock, Key, ArrowRight, Video } from 'lucide-react'
import { format, isAfter, isSameDay } from 'date-fns'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth'

export default function DashboardPage() {
  const { user, profile } = useAuth()
  const [bookings, setBookings] = useState([])
  const [stats, setStats] = useState({ total: 0, upcoming: 0, today: 0 })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchBookings()
  }, [user])

  async function fetchBookings() {
    const { data } = await supabase
      .from('bookings')
      .select('*, api_keys(name)')
      .eq('user_id', user.id)
      .eq('status', 'confirmed')
      .order('start_time', { ascending: true })
    
    if (data) {
      setBookings(data)
      const now = new Date()
      const today = data.filter(b => isSameDay(new Date(b.start_time), now))
      const upcoming = data.filter(b => isAfter(new Date(b.start_time), now))
      setStats({ total: data.length, upcoming: upcoming.length, today: today.length })
    }
    setLoading(false)
  }

  const upcoming = bookings.filter(b => isAfter(new Date(b.start_time), new Date())).slice(0, 5)

  if (loading) return <div className="loading">Loading…</div>

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">Good {getGreeting()}, {profile?.full_name?.split(' ')[0]}</h1>
        <p className="page-subtitle">Here's what's on your schedule.</p>
      </div>

      {/* Stats */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value">{stats.today}</div>
          <div className="stat-label">Today's meetings</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.upcoming}</div>
          <div className="stat-label">Upcoming bookings</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.total}</div>
          <div className="stat-label">Total bookings</div>
        </div>
      </div>

      {/* Upcoming bookings */}
      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Upcoming meetings</div>
            <div className="card-subtitle">Your next scheduled sessions</div>
          </div>
          <Link to="/bookings" className="btn btn-ghost btn-sm">
            View all <ArrowRight size={13} />
          </Link>
        </div>

        {upcoming.length === 0 ? (
          <div className="empty-state">
            <Calendar size={32} strokeWidth={1} />
            <h3>No upcoming meetings</h3>
            <p>Share your booking link to start getting appointments.</p>
            <div style={{ marginTop: 16 }}>
              <Link to="/api-keys" className="btn btn-primary btn-sm">
                <Key size={13} /> Generate booking link
              </Link>
            </div>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Guest</th>
                  <th>Date & time</th>
                  <th>Duration</th>
                  <th>Source</th>
                </tr>
              </thead>
              <tbody>
                {upcoming.map(b => (
                  <tr key={b.id}>
                    <td>
                      <div style={{ fontWeight: 500 }}>{b.guest_name}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text3)' }}>{b.guest_email}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{format(new Date(b.start_time), 'MMM d, yyyy')}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text3)' }}>
                        {format(new Date(b.start_time), 'h:mm a')} — {format(new Date(b.end_time), 'h:mm a')}
                      </div>
                    </td>
                    <td style={{ color: 'var(--text2)' }}>
                      <Clock size={13} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                      {profile?.meeting_duration} min
                    </td>
                    <td>
                      {b.api_keys?.name
                        ? <span className="badge badge-green">{b.api_keys.name}</span>
                        : <span className="badge badge-gray">Direct</span>
                      }
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Quick actions */}
      <div style={{ marginTop: 24, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <Link to="/availability" className="btn btn-secondary">
          <Clock size={14} /> Set availability
        </Link>
        <Link to="/api-keys" className="btn btn-secondary">
          <Key size={14} /> Manage API keys
        </Link>
      </div>
    </div>
  )
}

function getGreeting() {
  const h = new Date().getHours()
  if (h < 12) return 'morning'
  if (h < 17) return 'afternoon'
  return 'evening'
}
