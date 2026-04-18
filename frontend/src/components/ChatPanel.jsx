import { useRef, useEffect, useState, useCallback } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { sendChatMessage, addUserMessage, clearChat } from '../store/chatSlice'
import { fetchInteractions } from '../store/interactionSlice'
import { Send, Bot, Trash2, Mic, MicOff } from 'lucide-react'
import toast from 'react-hot-toast'

const EXAMPLES = [
  "Met Dr. Sharma today, discussed OncoBoost Phase III data, very positive reception",
  "Call with Dr. Patel about Product X side effects, he had concerns",
  "Get history for Dr. Sharma",
  "Suggest follow-ups for Dr. Kumar after discussing efficacy data",
  "Analyze sentiment: Dr. Mehta seemed hesitant and asked many questions about side effects",
]

export default function ChatPanel() {
  const dispatch = useDispatch()
  const { messages, loading } = useSelector(state => state.chat)
  const [input, setInput] = useState('')
  const [isListening, setIsListening] = useState(false)
  const [voiceSupported, setVoiceSupported] = useState(false)
  const bottomRef = useRef(null)
  const recognitionRef = useRef(null)

  // Check for voice support
  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      setVoiceSupported(true)
    }
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  const handleSend = async () => {
    if (!input.trim() || loading) return
    const msg = input.trim()
    setInput('')
    dispatch(addUserMessage(msg))
    await dispatch(sendChatMessage(msg))
    dispatch(fetchInteractions())
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleExample = (example) => setInput(example)
  const handleClear = () => dispatch(clearChat())

  // Voice Input using Web Speech API
  const toggleVoice = useCallback(() => {
    if (!voiceSupported) {
      toast.error('Voice input not supported in this browser. Use Chrome.')
      return
    }

    if (isListening) {
      recognitionRef.current?.stop()
      setIsListening(false)
      return
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    const recognition = new SpeechRecognition()
    recognitionRef.current = recognition

    recognition.continuous = false
    recognition.interimResults = true
    recognition.lang = 'en-US'

    recognition.onstart = () => {
      setIsListening(true)
      toast('🎤 Listening... speak now', { duration: 2000 })
    }

    recognition.onresult = (event) => {
      let transcript = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript
      }
      setInput(transcript)
    }

    recognition.onend = () => {
      setIsListening(false)
    }

    recognition.onerror = (event) => {
      setIsListening(false)
      if (event.error !== 'no-speech') {
        toast.error(`Voice error: ${event.error}`)
      }
    }

    recognition.start()
  }, [isListening, voiceSupported])

  return (
    <div className="card" style={{ position: 'sticky', top: 76 }}>
      <div className="card-header">
        <span className="card-title">
          <Bot size={16} style={{ color: 'var(--primary)' }} />
          AI Assistant
          <span style={{
            fontSize: 10, background: 'var(--primary-light)', color: 'var(--primary)',
            padding: '2px 6px', borderRadius: 4, fontWeight: 600
          }}>
            LangGraph
          </span>
        </span>
        {messages.length > 0 && (
          <button className="btn btn-ghost btn-sm" onClick={handleClear} title="Clear chat">
            <Trash2 size={13} />
          </button>
        )}
      </div>

      <div className="chat-panel">
        <div className="chat-messages">
          {messages.length === 0 ? (
            <div className="chat-empty">
              <div className="chat-empty-icon">🤖</div>
              <div className="chat-empty-title">Log interaction via chat</div>
              <div className="chat-empty-hint">
                Describe your HCP meeting in natural language or use the mic
              </div>
              {voiceSupported && (
                <div style={{
                  fontSize: 11, color: 'var(--primary)', background: 'var(--primary-light)',
                  padding: '4px 10px', borderRadius: 12, marginTop: 4
                }}>
                  🎤 Voice input supported
                </div>
              )}
              <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 6, width: '100%' }}>
                {EXAMPLES.map((ex, i) => (
                  <button key={i} className="chat-example-pill" onClick={() => handleExample(ex)}>
                    {ex}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {messages.map((msg) => (
                <div key={msg.id} className={`chat-message ${msg.role}`}>
                  {msg.role === 'assistant' && msg.tool_used && (
                    <div className="tool-badge">🔧 {msg.tool_used.replace(/_/g, ' ')}</div>
                  )}
                  {msg.content}
                </div>
              ))}
              {loading && (
                <div className="typing-indicator">
                  <div className="typing-dot" /><div className="typing-dot" /><div className="typing-dot" />
                </div>
              )}
            </>
          )}
          <div ref={bottomRef} />
        </div>

        <div className="chat-input-area">
          {/* Voice button */}
          {voiceSupported && (
            <button
              onClick={toggleVoice}
              title={isListening ? "Stop listening" : "Voice input"}
              style={{
                width: 36, height: 36, borderRadius: '50%', border: 'none', cursor: 'pointer',
                background: isListening ? '#FEE2E2' : 'var(--gray-100)',
                color: isListening ? '#DC2626' : 'var(--gray-500)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0, transition: 'all 0.2s',
                animation: isListening ? 'pulse 1s infinite' : 'none',
              }}
            >
              {isListening ? <MicOff size={16} /> : <Mic size={16} />}
            </button>
          )}

          <textarea
            className="chat-input"
            rows={2}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              isListening
                ? '🎤 Listening...'
                : 'Describe interaction... e.g. "Met Dr. Sharma, discussed Product X"'
            }
            disabled={loading}
            style={{ borderColor: isListening ? '#DC2626' : undefined }}
          />
          <button
            className="chat-send-btn"
            onClick={handleSend}
            disabled={!input.trim() || loading}
          >
            <Send size={16} />
          </button>
        </div>
      </div>

      <style>{`
        @keyframes pulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.1); }
        }
      `}</style>
    </div>
  )
}
