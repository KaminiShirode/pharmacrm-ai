import { useEffect, useState } from 'react'
import api from '../api/api'
import { Activity, TrendingUp, Users, Calendar, Smile, Meh, Frown } from 'lucide-react'

const DAYS_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export default function Dashboard() {
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/dashboard/stats')
      .then(r => setStats(r.data))
      .catch(() => setStats(null))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return (
    <div style={{ textAlign: 'center', padding: 60 }}>
      <div className="spinner" style={{ margin: '0 auto' }} />
      <p style={{ marginTop: 12, color: 'var(--gray-400)' }}>Loading dashboard...</p>
    </div>
  )

  if (!stats) return (
    <div className="empty-state">
      <p>Could not load dashboard stats.</p>
    </div>
  )

  const sentimentTotal = Object.values(stats.sentiment_breakdown).reduce((a, b) => a + b, 0) || 1
  const maxDaily = Math.max(...Object.values(stats.daily_counts), 1)

  return (
    <div>
      <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 20 }}>Dashboard</h2>

      {/* Stat Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 24 }}>
        <StatCard
          icon={<Activity size={18} color="#2563EB" />}
          label="Total Interactions"
          value={stats.total_interactions}
          bg="#EFF6FF"
        />
        <StatCard
          icon={<Calendar size={18} color="#7C3AED" />}
          label="This Week"
          value={stats.this_week}
          bg="#F5F3FF"
        />
        <StatCard
          icon={<TrendingUp size={18} color="#059669" />}
          label="Positive Rate"
          value={`${stats.positive_rate}%`}
          bg="#ECFDF5"
        />
        <StatCard
          icon={<Users size={18} color="#D97706" />}
          label="Unique HCPs"
          value={stats.top_hcps.length}
          bg="#FFFBEB"
        />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>

        {/* Sentiment Breakdown */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">HCP Sentiment Breakdown</span>
          </div>
          <div className="card-body">
            {[
              { key: 'positive', label: 'Positive', icon: <Smile size={14} />, color: '#059669', bg: '#ECFDF5', bar: '#34D399' },
              { key: 'neutral',  label: 'Neutral',  icon: <Meh size={14} />,   color: '#0369A1', bg: '#F0F9FF', bar: '#38BDF8' },
              { key: 'negative', label: 'Negative', icon: <Frown size={14} />, color: '#DC2626', bg: '#FEF2F2', bar: '#F87171' },
            ].map(({ key, label, icon, color, bg, bar }) => {
              const count = stats.sentiment_breakdown[key] || 0
              const pct = Math.round((count / sentimentTotal) * 100)
              return (
                <div key={key} style={{ marginBottom: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color }}>
                      {icon} {label}
                    </span>
                    <span style={{ fontSize: 12, color: 'var(--gray-500)' }}>{count} ({pct}%)</span>
                  </div>
                  <div style={{ height: 8, background: 'var(--gray-100)', borderRadius: 4, overflow: 'hidden' }}>
                    <div style={{
                      height: '100%', width: `${pct}%`, background: bar,
                      borderRadius: 4, transition: 'width 0.6s ease'
                    }} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Top HCPs */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Top HCPs by Interactions</span>
          </div>
          <div className="card-body">
            {stats.top_hcps.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--gray-400)', textAlign: 'center', paddingTop: 20 }}>
                No interactions yet
              </p>
            ) : (
              stats.top_hcps.map(({ name, count }, idx) => {
                const maxCount = stats.top_hcps[0].count || 1
                const pct = Math.round((count / maxCount) * 100)
                const colors = ['#2563EB', '#7C3AED', '#059669', '#D97706', '#DC2626']
                return (
                  <div key={name} style={{ marginBottom: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <span style={{ fontSize: 13, fontWeight: 500 }}>
                        <span style={{ color: colors[idx], marginRight: 6 }}>#{idx + 1}</span>
                        Dr. {name}
                      </span>
                      <span style={{ fontSize: 12, color: 'var(--gray-500)' }}>
                        {count} visit{count !== 1 ? 's' : ''}
                      </span>
                    </div>
                    <div style={{ height: 6, background: 'var(--gray-100)', borderRadius: 3, overflow: 'hidden' }}>
                      <div style={{
                        height: '100%', width: `${pct}%`,
                        background: colors[idx], borderRadius: 3,
                        transition: 'width 0.6s ease'
                      }} />
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      </div>

      {/* Activity This Week */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">Activity This Week</span>
          <span style={{ fontSize: 11, color: 'var(--gray-400)' }}>interactions per day</span>
        </div>
        <div className="card-body">
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, height: 100, paddingBottom: 8 }}>
            {DAYS_ORDER.map(day => {
              const count = stats.daily_counts[day] || 0
              const height = maxDaily > 0 ? Math.max((count / maxDaily) * 80, count > 0 ? 8 : 0) : 0
              return (
                <div key={day} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 11, color: 'var(--gray-500)', fontWeight: 500 }}>{count || ''}</span>
                  <div style={{
                    width: '100%', height: height || 4,
                    background: count > 0 ? '#2563EB' : 'var(--gray-100)',
                    borderRadius: 4, transition: 'height 0.5s ease',
                    opacity: count > 0 ? 1 : 0.4,
                  }} />
                  <span style={{ fontSize: 11, color: 'var(--gray-400)' }}>{day}</span>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Interaction Type Breakdown */}
      <div className="card" style={{ marginTop: 20 }}>
        <div className="card-header">
          <span className="card-title">Interaction Types</span>
        </div>
        <div className="card-body" style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          {Object.entries(stats.type_breakdown).map(([type, count]) => (
            <div key={type} style={{
              background: 'var(--gray-50)', border: '1px solid var(--gray-200)',
              borderRadius: 8, padding: '10px 18px', textAlign: 'center'
            }}>
              <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--primary)' }}>{count}</div>
              <div style={{ fontSize: 11, color: 'var(--gray-500)', marginTop: 2 }}>{type}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function StatCard({ icon, label, value, bg }) {
  return (
    <div className="card" style={{ padding: '16px 20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
        <div style={{ background: bg, padding: 8, borderRadius: 8 }}>{icon}</div>
        <span style={{ fontSize: 12, color: 'var(--gray-500)', fontWeight: 500 }}>{label}</span>
      </div>
      <div style={{ fontSize: 26, fontWeight: 700, color: 'var(--gray-900)' }}>{value}</div>
    </div>
  )
}
