'use client'

import React, { useState } from 'react'
import { cn } from '@/lib/utils'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { FiMessageSquare, FiFileText, FiCalendar, FiCheckSquare, FiChevronLeft, FiChevronRight, FiCpu, FiMic } from 'react-icons/fi'

import ChatSection from './sections/ChatSection'
import MyNotesSection from './sections/MyNotesSection'
import StudyPlannerSection from './sections/StudyPlannerSection'
import type { PlannerData } from './sections/StudyPlannerSection'
import RevisionTestsSection from './sections/RevisionTestsSection'
import VoiceTutorSection from './sections/VoiceTutorSection'

// ErrorBoundary
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-serif font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm font-sans">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground text-sm font-sans"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// Agent info
const AGENTS = [
  { id: '69a4fd686f8bdb5f8163f97e', name: 'Study Helper', purpose: 'Answers questions using your uploaded notes' },
  { id: '69a4fd7b6f8bdb5f8163f980', name: 'Study Planner', purpose: 'Generates personalized study plans and practice tests' },
  { id: '69a50028b804714191c768d2', name: 'Voice Tutor', purpose: 'Voice-based multilingual tutoring' },
]

// Nav items
const NAV_ITEMS = [
  { id: 'chat', label: 'Chat', icon: FiMessageSquare },
  { id: 'voice', label: 'Voice Tutor', icon: FiMic },
  { id: 'notes', label: 'My Notes', icon: FiFileText },
  { id: 'planner', label: 'Study Planner', icon: FiCalendar },
  { id: 'revision', label: 'Revision & Tests', icon: FiCheckSquare },
]

export default function Page() {
  const [activeScreen, setActiveScreen] = useState('chat')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [sampleMode, setSampleMode] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [plannerData, setPlannerData] = useState<PlannerData | null>(null)

  const handleAgentActive = (id: string | null) => {
    setActiveAgentId(id)
  }

  const handlePlannerData = (data: PlannerData) => {
    setPlannerData(data)
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground flex">
        {/* Sidebar */}
        <aside
          className={cn(
            'flex flex-col border-r border-border bg-[hsl(var(--sidebar-background))] text-[hsl(var(--sidebar-foreground))] transition-all duration-300 flex-shrink-0',
            sidebarCollapsed ? 'w-16' : 'w-64'
          )}
        >
          {/* Brand */}
          <div className="flex items-center justify-between px-4 py-5 border-b border-[hsl(var(--sidebar-border))]">
            {!sidebarCollapsed && (
              <h1 className="text-lg font-serif font-bold tracking-tight" style={{ letterSpacing: '-0.02em' }}>
                AI Study Helper
              </h1>
            )}
            <button
              onClick={() => setSidebarCollapsed(prev => !prev)}
              className="p-1.5 hover:bg-[hsl(var(--sidebar-accent))] transition-colors"
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {sidebarCollapsed ? <FiChevronRight className="w-4 h-4" /> : <FiChevronLeft className="w-4 h-4" />}
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 py-3 px-2 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              const isActive = activeScreen === item.id
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveScreen(item.id)}
                  className={cn(
                    'w-full flex items-center gap-3 px-3 py-2.5 text-sm font-sans transition-colors',
                    isActive
                      ? 'bg-[hsl(var(--sidebar-accent))] text-[hsl(var(--sidebar-accent-foreground))] font-semibold'
                      : 'text-[hsl(var(--sidebar-foreground))] hover:bg-[hsl(var(--sidebar-accent))]',
                    sidebarCollapsed && 'justify-center px-0'
                  )}
                  title={sidebarCollapsed ? item.label : undefined}
                >
                  <Icon className="w-4.5 h-4.5 flex-shrink-0" />
                  {!sidebarCollapsed && <span>{item.label}</span>}
                </button>
              )
            })}
          </nav>

          {/* Agent Status (bottom of sidebar) */}
          {!sidebarCollapsed && (
            <div className="px-3 py-4 border-t border-[hsl(var(--sidebar-border))]">
              <div className="flex items-center gap-1.5 mb-2">
                <FiCpu className="w-3.5 h-3.5 text-muted-foreground" />
                <span className="text-xs font-sans font-semibold uppercase tracking-wider text-muted-foreground">Agents</span>
              </div>
              <div className="space-y-1.5">
                {AGENTS.map((agent) => (
                  <div key={agent.id} className="flex items-center gap-2">
                    <span className={cn(
                      'w-1.5 h-1.5 rounded-full flex-shrink-0',
                      activeAgentId === agent.id ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/40'
                    )} />
                    <span className="text-xs font-sans text-muted-foreground truncate">{agent.name}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* Main content area */}
        <main className="flex-1 flex flex-col min-h-screen overflow-hidden">
          {/* Top bar */}
          <div className="flex items-center justify-end px-6 py-3 border-b border-border bg-card">
            <div className="flex items-center gap-2">
              <Label htmlFor="sample-toggle" className="text-xs font-sans text-muted-foreground cursor-pointer">
                Sample Data
              </Label>
              <Switch
                id="sample-toggle"
                checked={sampleMode}
                onCheckedChange={setSampleMode}
              />
            </div>
          </div>

          {/* Screen content */}
          <div className="flex-1 overflow-hidden">
            {activeScreen === 'chat' && (
              <ChatSection
                onAgentActive={handleAgentActive}
                sampleMode={sampleMode}
              />
            )}
            {activeScreen === 'voice' && (
              <VoiceTutorSection
                onAgentActive={handleAgentActive}
                sampleMode={sampleMode}
              />
            )}
            {activeScreen === 'notes' && (
              <MyNotesSection
                sampleMode={sampleMode}
              />
            )}
            {activeScreen === 'planner' && (
              <StudyPlannerSection
                plannerData={plannerData}
                onPlannerData={handlePlannerData}
                onAgentActive={handleAgentActive}
                sampleMode={sampleMode}
              />
            )}
            {activeScreen === 'revision' && (
              <RevisionTestsSection
                plannerData={plannerData}
                sampleMode={sampleMode}
                onAgentActive={handleAgentActive}
              />
            )}
          </div>
        </main>
      </div>
    </ErrorBoundary>
  )
}
