import { useDispatch, useSelector } from 'react-redux'
import { deleteInteraction } from '../store/interactionSlice'
import toast from 'react-hot-toast'
import { Trash2, Edit2, Sparkles, ClipboardList } from 'lucide-react'
import api from '../api/api'
import { useState } from 'react'

const sentimentBadge = (s) => {
  const map = {
    positive: 'badge-positive',
    neutral: 'badge-neutral',
    negative: 'badge-negative',
  }
  const icons = { positive: '😊', neutral: '😐', negative: '😞' }
  return <span className={`badge ${map[s] || 'badge-neutral'}`}>{icons[s]} {s}</span>
}

const typeBadge = (t) => {
  const cl = t === 'Call' ? 'badge-call' : 'badge-meeting'
  return <span className={`badge ${cl}`}>{t}</span>
}

export default function InteractionList() {
  const dispatch = useDispatch()
  const { items, loading } = useSelector(state => state.interactions)
  const [expandedId, setExpandedId] = useState(null)
  const [loadingSuggestions, setLoadingSuggestions] = useState(null)

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this interaction?')) return
    try {
      await dispatch(deleteInteraction(id)).unwrap()
      toast.success('Deleted')
    } catch {
      toast.error('Failed to delete')
    }
  }

  const handleGetSuggestions = async (id) => {
    setLoadingSuggestions(id)
    try {
      await api.get(`/interactions/${id}/suggest-followup`)
      toast.success('Suggestions updated!')
    } catch {
      toast.error('Could not get suggestions')
    } finally {
      setLoadingSuggestions(null)
    }
  }

  if (loading) {
    return (
      <div className="empty-state">
        <div className="spinner" style={{ margin: '0 auto 12px' }} />
        Loading interactions...
      </div>
    )
  }

  if (!items.length) {
    return (
      <div className="empty-state">
        <ClipboardList size={40} />
        <p style={{ fontWeight: 500, color: 'var(--gray-600)', marginTop: 8 }}>No interactions yet</p>
        <p style={{ fontSize: 12, marginTop: 4 }}>Log your first HCP interaction using the form or AI chat</p>
      </div>
    )
  }

  return (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ fontSize: 15, fontWeight: 600 }}>Interaction History</h2>
        <span style={{ fontSize: 12, color: 'var(--gray-400)' }}>{items.length} interactions</span>
      </div>

      {items.map(interaction => (
        <div key={interaction.id} className="interaction-card">
          <div className="interaction-card-header">
            <div>
              <div className="interaction-hcp-name">Dr. {interaction.hcp_name}</div>
              <div className="interaction-meta">
                {interaction.date} {interaction.time && `at ${interaction.time}`}
                {interaction.attendees && ` · ${interaction.attendees}`}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              {typeBadge(interaction.interaction_type || 'Meeting')}
              {sentimentBadge(interaction.sentiment || 'neutral')}
            </div>
          </div>

          {interaction.topics_discussed && (
            <div className="interaction-topics">
              <strong style={{ fontSize: 11, textTransform: 'uppercase', color: 'var(--gray-400)', letterSpacing: '0.4px' }}>Topics: </strong>
              {interaction.topics_discussed}
            </div>
          )}

          {expandedId === interaction.id && (
            <div style={{ marginBottom: 12 }}>
              {interaction.outcomes && (
                <div style={{ fontSize: 12, color: 'var(--gray-600)', marginBottom: 4 }}>
                  <strong>Outcomes:</strong> {interaction.outcomes}
                </div>
              )}
              {interaction.follow_up_actions && (
                <div style={{ fontSize: 12, color: 'var(--gray-600)', marginBottom: 4 }}>
                  <strong>Follow-ups:</strong> {interaction.follow_up_actions}
                </div>
              )}
              {interaction.materials_shared && (
                <div style={{ fontSize: 12, color: 'var(--gray-600)', marginBottom: 4 }}>
                  <strong>Materials:</strong> {interaction.materials_shared}
                </div>
              )}
              {interaction.samples_distributed && (
                <div style={{ fontSize: 12, color: 'var(--gray-600)', marginBottom: 4 }}>
                  <strong>Samples:</strong> {interaction.samples_distributed}
                </div>
              )}
              {interaction.ai_suggested_followups && (
                <div className="ai-followup-badge">
                  <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--primary)', marginBottom: 4 }}>
                    ✨ AI Suggested Follow-ups
                  </div>
                  {interaction.ai_suggested_followups}
                </div>
              )}
              {interaction.raw_chat_input && (
                <div style={{ fontSize: 11, color: 'var(--gray-400)', marginTop: 8, fontStyle: 'italic' }}>
                  Logged via AI chat: "{interaction.raw_chat_input.slice(0, 100)}..."
                </div>
              )}
            </div>
          )}

          <div className="interaction-actions">
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => setExpandedId(expandedId === interaction.id ? null : interaction.id)}
            >
              {expandedId === interaction.id ? 'Hide details' : 'Show details'}
            </button>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => handleGetSuggestions(interaction.id)}
              disabled={loadingSuggestions === interaction.id}
            >
              {loadingSuggestions === interaction.id ? (
                <span className="spinner" style={{ width: 12, height: 12 }} />
              ) : (
                <Sparkles size={12} />
              )}
              AI Suggest
            </button>
            <button
              className="btn btn-danger btn-sm"
              onClick={() => handleDelete(interaction.id)}
            >
              <Trash2 size={12} /> Delete
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
