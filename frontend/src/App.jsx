import { useEffect, useState } from 'react'
import { useDispatch } from 'react-redux'
import { Toaster } from 'react-hot-toast'
import { fetchInteractions } from './store/interactionSlice'
import LogForm from './components/LogForm'
import ChatPanel from './components/ChatPanel'
import InteractionList from './components/InteractionList'
import Dashboard from './components/Dashboard'
import { Activity, List, LayoutDashboard } from 'lucide-react'
import './App.css'

function App() {
  const dispatch = useDispatch()
  const [activeTab, setActiveTab] = useState('log')

  useEffect(() => {
    dispatch(fetchInteractions())
  }, [dispatch])

  return (
    <div className="app">
      <Toaster position="top-right" />

      <header className="header">
        <div className="header-content">
          <div className="header-brand">
            <Activity size={22} className="brand-icon" />
            <span className="brand-name">HCP CRM</span>
            <span className="brand-tag">AI-First</span>
          </div>
          <nav className="nav-tabs">
            <button
              className={`nav-tab ${activeTab === 'log' ? 'active' : ''}`}
              onClick={() => setActiveTab('log')}
            >
              Log Interaction
            </button>
            <button
              className={`nav-tab ${activeTab === 'history' ? 'active' : ''}`}
              onClick={() => setActiveTab('history')}
            >
              <List size={14} /> History
            </button>
            <button
              className={`nav-tab ${activeTab === 'dashboard' ? 'active' : ''}`}
              onClick={() => setActiveTab('dashboard')}
            >
              <LayoutDashboard size={14} /> Dashboard
            </button>
          </nav>
        </div>
      </header>

      <main className="main">
        {activeTab === 'log' && (
          <div className="log-layout">
            <div className="form-section"><LogForm /></div>
            <div className="chat-section"><ChatPanel /></div>
          </div>
        )}
        {activeTab === 'history' && (
          <div className="history-section"><InteractionList /></div>
        )}
        {activeTab === 'dashboard' && (
          <div className="history-section"><Dashboard /></div>
        )}
      </main>
    </div>
  )
}

export default App
