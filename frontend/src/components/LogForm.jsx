import { useState } from 'react'
import { useDispatch } from 'react-redux'
import toast from 'react-hot-toast'
import { createInteraction, fetchInteractions } from '../store/interactionSlice'
import { ClipboardList, Mic, Plus, Sparkles } from 'lucide-react'
import api from '../api/api'

const defaultForm = {
  hcp_name: '',
  interaction_type: 'Meeting',
  date: new Date().toISOString().split('T')[0],
  time: new Date().toTimeString().slice(0, 5),
  attendees: '',
  topics_discussed: '',
  materials_shared: '',
  samples_distributed: '',
  sentiment: 'neutral',
  outcomes: '',
  follow_up_actions: '',
}

export default function LogForm() {
  const dispatch = useDispatch()
  const [form, setForm] = useState(defaultForm)
  const [loading, setLoading] = useState(false)
  const [aiSuggestions, setAiSuggestions] = useState('')
  const [gettingSuggestions, setGettingSuggestions] = useState(false)

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  const handleSentiment = (value) => {
    setForm({ ...form, sentiment: value })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.hcp_name.trim()) {
      toast.error('HCP name is required')
      return
    }
    setLoading(true)
    try {
      await dispatch(createInteraction(form)).unwrap()
      toast.success('Interaction logged successfully!')
      dispatch(fetchInteractions())
      setForm(defaultForm)
      setAiSuggestions('')
    } catch (err) {
      toast.error('Failed to log interaction')
    } finally {
      setLoading(false)
    }
  }

  const handleGetSuggestions = async () => {
    if (!form.hcp_name || !form.topics_discussed) {
      toast.error('Fill HCP name and topics first')
      return
    }
    setGettingSuggestions(true)
    try {
      const res = await api.post('/chat', {
        message: `Suggest 3 follow-up actions for a ${form.interaction_type} with Dr. ${form.hcp_name}. Topics: ${form.topics_discussed}. Sentiment: ${form.sentiment}. Outcomes: ${form.outcomes}. Give bullet points.`
      })
      setAiSuggestions(res.data.reply)
    } catch {
      toast.error('Could not get AI suggestions')
    } finally {
      setGettingSuggestions(false)
    }
  }

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-title">
          <ClipboardList size={16} />
          Log HCP Interaction
        </span>
        <span style={{ fontSize: 11, color: 'var(--gray-400)' }}>Structured Form</span>
      </div>
      <div className="card-body">
        <form onSubmit={handleSubmit}>
          {/* Row 1: HCP Name + Type */}
          <div className="section-title">Interaction Details</div>
          <div className="form-grid">
            <div className="form-group">
              <label>HCP Name *</label>
              <input
                name="hcp_name"
                value={form.hcp_name}
                onChange={handleChange}
                placeholder="Search or enter HCP name..."
                required
              />
            </div>
            <div className="form-group">
              <label>Interaction Type</label>
              <select name="interaction_type" value={form.interaction_type} onChange={handleChange}>
                <option value="Meeting">Meeting</option>
                <option value="Call">Call</option>
                <option value="Email">Email</option>
                <option value="Conference">Conference</option>
                <option value="Virtual">Virtual Meeting</option>
              </select>
            </div>
            <div className="form-group">
              <label>Date</label>
              <input type="date" name="date" value={form.date} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label>Time</label>
              <input type="time" name="time" value={form.time} onChange={handleChange} />
            </div>
            <div className="form-group full">
              <label>Attendees</label>
              <input
                name="attendees"
                value={form.attendees}
                onChange={handleChange}
                placeholder="Enter names or search..."
              />
            </div>
          </div>

          {/* Topics */}
          <div className="section-title">Discussion</div>
          <div className="form-grid">
            <div className="form-group full">
              <label>Topics Discussed</label>
              <textarea
                name="topics_discussed"
                value={form.topics_discussed}
                onChange={handleChange}
                placeholder="Enter key discussion points..."
                rows={3}
              />
            </div>
          </div>

          {/* Materials & Samples */}
          <div className="section-title">Materials & Samples</div>
          <div className="form-grid">
            <div className="form-group">
              <label>Materials Shared</label>
              <input
                name="materials_shared"
                value={form.materials_shared}
                onChange={handleChange}
                placeholder="e.g. Product brochure, Clinical study"
              />
            </div>
            <div className="form-group">
              <label>Samples Distributed</label>
              <input
                name="samples_distributed"
                value={form.samples_distributed}
                onChange={handleChange}
                placeholder="e.g. OncoBoost 10mg x5"
              />
            </div>
          </div>

          {/* Sentiment */}
          <div className="section-title">HCP Sentiment</div>
          <div className="form-group" style={{ marginBottom: 16 }}>
            <div className="sentiment-group">
              {['positive', 'neutral', 'negative'].map(s => (
                <button
                  key={s}
                  type="button"
                  className={`sentiment-btn ${s} ${form.sentiment === s ? 'active' : ''}`}
                  onClick={() => handleSentiment(s)}
                >
                  {s === 'positive' ? '😊 Positive' : s === 'neutral' ? '😐 Neutral' : '😞 Negative'}
                </button>
              ))}
            </div>
          </div>

          {/* Outcomes & Follow-up */}
          <div className="section-title">Outcomes</div>
          <div className="form-grid">
            <div className="form-group full">
              <label>Outcomes / Agreements</label>
              <textarea
                name="outcomes"
                value={form.outcomes}
                onChange={handleChange}
                placeholder="Key outcomes or agreements..."
                rows={2}
              />
            </div>
            <div className="form-group full">
              <label>Follow-up Actions</label>
              <textarea
                name="follow_up_actions"
                value={form.follow_up_actions}
                onChange={handleChange}
                placeholder="Enter next steps or tasks..."
                rows={2}
              />
            </div>
          </div>

          {/* AI Suggestions */}
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={handleGetSuggestions}
            disabled={gettingSuggestions}
            style={{ marginBottom: 8 }}
          >
            {gettingSuggestions ? (
              <><span className="spinner" style={{ width: 14, height: 14 }} /> Getting suggestions...</>
            ) : (
              <><Sparkles size={14} /> AI Suggested Follow-ups</>
            )}
          </button>

          {aiSuggestions && (
            <div className="ai-suggestions">
              <div className="ai-suggestions-title">
                <Sparkles size={12} /> AI Suggested Follow-ups
              </div>
              {aiSuggestions.split('\n').filter(l => l.trim()).map((line, i) => (
                <div key={i} className="ai-suggestion-item">{line.replace(/^[-•*]\s*/, '')}</div>
              ))}
            </div>
          )}

          {/* Submit */}
          <div style={{ marginTop: 20 }}>
            <button
              type="submit"
              className="btn btn-primary btn-full"
              disabled={loading}
            >
              {loading ? (
                <><span className="spinner" style={{ width: 16, height: 16, borderTopColor: '#fff' }} /> Saving...</>
              ) : (
                <><Plus size={16} /> Log Interaction</>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
