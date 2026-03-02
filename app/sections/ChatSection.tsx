'use client'

import React, { useState, useRef, useEffect } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { getDocuments } from '@/lib/ragKnowledgeBase'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { FiSend, FiBook, FiUser, FiAlertCircle, FiRefreshCw } from 'react-icons/fi'

const STUDY_HELPER_AGENT_ID = '69a4fd686f8bdb5f8163f97e'
const RAG_ID = '69a4fd58f572c99c0ffc04e6'

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  sources?: string
  followUp?: string
  error?: boolean
}

interface ChatSectionProps {
  onAgentActive: (id: string | null) => void
  sampleMode: boolean
}

function renderMarkdown(text: string): string {
  if (!text) return ''
  let html = text
    .replace(/^### (.*$)/gim, '<h3 class="text-lg font-serif font-bold mt-4 mb-2 tracking-tight">$1</h3>')
    .replace(/^## (.*$)/gim, '<h2 class="text-xl font-serif font-bold mt-5 mb-2 tracking-tight">$1</h2>')
    .replace(/^# (.*$)/gim, '<h1 class="text-2xl font-serif font-bold mt-6 mb-3 tracking-tight">$1</h1>')
    .replace(/\*\*(.*?)\*\*/g, '<strong class="font-semibold">$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/`(.*?)`/g, '<code class="bg-muted px-1 py-0.5 text-sm font-mono">$1</code>')
    .replace(/^\- (.*$)/gim, '<li class="ml-4 list-disc leading-relaxed">$1</li>')
    .replace(/^\d+\. (.*$)/gim, '<li class="ml-4 list-decimal leading-relaxed">$1</li>')
    .replace(/\n\n/g, '<br/><br/>')
    .replace(/\n/g, '<br/>')
  return html
}

const SAMPLE_MESSAGES: ChatMessage[] = [
  {
    id: 's1',
    role: 'user',
    content: 'What are the key differences between mitosis and meiosis?',
  },
  {
    id: 's2',
    role: 'assistant',
    content: '## Mitosis vs Meiosis\n\n**Mitosis** produces two identical daughter cells with the same chromosome number as the parent cell. It is used for growth and repair.\n\n**Meiosis** produces four genetically unique daughter cells with half the chromosome number. It is used for producing gametes (sex cells).\n\n### Key Differences:\n\n- **Number of divisions:** Mitosis has 1 division; Meiosis has 2 divisions\n- **Daughter cells:** Mitosis produces 2 diploid cells; Meiosis produces 4 haploid cells\n- **Genetic variation:** Mitosis produces identical cells; Meiosis introduces variation through crossing over\n- **Purpose:** Mitosis is for growth/repair; Meiosis is for reproduction',
    sources: 'Biology Chapter 5 Notes, Cell Division Study Guide',
    followUp: 'What is crossing over in meiosis? How do errors in meiosis lead to genetic disorders?',
  },
]

export default function ChatSection({ onAgentActive, sampleMode }: ChatSectionProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [docCount, setDocCount] = useState(0)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    async function fetchDocCount() {
      try {
        const res = await getDocuments(RAG_ID)
        if (res.success && Array.isArray(res.documents)) {
          setDocCount(res.documents.length)
        }
      } catch {
        // silently fail
      }
    }
    fetchDocCount()
  }, [])

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, loading])

  const displayMessages = sampleMode && messages.length === 0 ? SAMPLE_MESSAGES : messages

  const handleSend = async () => {
    const trimmed = input.trim()
    if (!trimmed || loading) return

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: trimmed,
    }
    setMessages(prev => [...prev, userMsg])
    setInput('')
    setLoading(true)
    onAgentActive(STUDY_HELPER_AGENT_ID)

    try {
      const result = await callAIAgent(trimmed, STUDY_HELPER_AGENT_ID)
      if (result.success && result.response?.result) {
        const answer = result.response.result.answer || result.response.result.text || result.response?.message || ''
        const sources = result.response.result.sources || ''
        const followUp = result.response.result.follow_up_suggestions || ''
        const assistantMsg: ChatMessage = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: answer,
          sources,
          followUp,
        }
        setMessages(prev => [...prev, assistantMsg])
      } else {
        const errorMsg = result.error || result.response?.message || 'Something went wrong'
        setMessages(prev => [...prev, {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: errorMsg,
          error: true,
        }])
      }
    } catch {
      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'Network error. Please try again.',
        error: true,
      }])
    }

    setLoading(false)
    onAgentActive(null)
  }

  const handleRetry = async (msgContent: string) => {
    setMessages(prev => prev.slice(0, -1))
    setInput(msgContent)
  }

  const handleFollowUp = (suggestion: string) => {
    const trimmed = suggestion.split('?')[0]?.trim()
    if (trimmed) {
      setInput(trimmed + '?')
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-border">
        <div>
          <h1 className="text-2xl font-serif font-bold tracking-tight" style={{ letterSpacing: '-0.02em' }}>Chat</h1>
          <p className="text-sm text-muted-foreground mt-1" style={{ lineHeight: '1.7' }}>Ask questions about your study notes</p>
        </div>
        <Badge variant="outline" className="flex items-center gap-1.5 font-sans">
          <FiBook className="w-3 h-3" />
          {docCount} note{docCount !== 1 ? 's' : ''} active
        </Badge>
      </div>

      {/* Messages area */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-4 space-y-6">
        {displayMessages.length === 0 && !loading && (
          <div className="flex flex-col items-center justify-center h-full text-center py-20">
            <div className="w-16 h-16 border border-border flex items-center justify-center mb-6">
              <FiBook className="w-7 h-7 text-muted-foreground" />
            </div>
            <h2 className="text-xl font-serif font-bold tracking-tight mb-2" style={{ letterSpacing: '-0.02em' }}>Start a conversation</h2>
            <p className="text-muted-foreground text-sm max-w-md" style={{ lineHeight: '1.7' }}>
              Upload your notes in the My Notes section, then come back here to ask questions. The AI will reference your uploaded materials.
            </p>
          </div>
        )}

        {displayMessages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[80%] ${msg.role === 'user' ? 'text-right' : ''}`}>
              <div className="flex items-center gap-2 mb-1.5">
                {msg.role === 'assistant' && <FiBook className="w-3.5 h-3.5 text-muted-foreground" />}
                <span className="text-xs font-sans text-muted-foreground uppercase tracking-wider">
                  {msg.role === 'user' ? 'You' : 'Study Helper'}
                </span>
                {msg.role === 'user' && <FiUser className="w-3.5 h-3.5 text-muted-foreground" />}
              </div>
              <div className={`border border-border p-4 ${msg.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-card'} ${msg.error ? 'border-destructive' : ''}`}>
                {msg.error ? (
                  <div className="flex items-start gap-2">
                    <FiAlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-sm" style={{ lineHeight: '1.7' }}>{msg.content}</p>
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-2 text-xs"
                        onClick={() => handleRetry(msg.content)}
                      >
                        <FiRefreshCw className="w-3 h-3 mr-1" /> Retry
                      </Button>
                    </div>
                  </div>
                ) : msg.role === 'user' ? (
                  <p className="text-sm" style={{ lineHeight: '1.7' }}>{msg.content}</p>
                ) : (
                  <div
                    className="text-sm prose-sm font-sans"
                    style={{ lineHeight: '1.7' }}
                    dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.content) }}
                  />
                )}
              </div>

              {msg.role === 'assistant' && !msg.error && (
                <div className="mt-3 space-y-2">
                  {msg.sources && (
                    <div className="text-xs text-muted-foreground">
                      <span className="uppercase tracking-wider font-semibold">Sources:</span>{' '}
                      <span style={{ lineHeight: '1.7' }}>{msg.sources}</span>
                    </div>
                  )}
                  {msg.followUp && (
                    <div>
                      <span className="text-xs uppercase tracking-wider font-semibold text-muted-foreground">Follow-up suggestions:</span>
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {msg.followUp.split(/[,;?\n]/).filter(s => s.trim()).slice(0, 3).map((s, i) => (
                          <button
                            key={i}
                            onClick={() => handleFollowUp(s)}
                            className="text-xs border border-border px-2 py-1 bg-card hover:bg-secondary transition-colors font-sans"
                          >
                            {s.trim().replace(/^\d+\.\s*/, '')}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="max-w-[80%]">
              <div className="flex items-center gap-2 mb-1.5">
                <FiBook className="w-3.5 h-3.5 text-muted-foreground" />
                <span className="text-xs font-sans text-muted-foreground uppercase tracking-wider">Study Helper</span>
              </div>
              <div className="border border-border bg-card p-4">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <div className="flex gap-1">
                    <span className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                  <span className="text-xs">Searching your notes...</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Input bar */}
      <div className="border-t border-border px-6 py-4 bg-card">
        <div className="flex gap-3">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask a question about your study notes..."
            className="resize-none min-h-[44px] max-h-[120px] font-sans text-sm border-border bg-background"
            style={{ lineHeight: '1.7' }}
            rows={1}
            disabled={loading}
          />
          <Button
            onClick={handleSend}
            disabled={!input.trim() || loading}
            className="px-4 self-end"
          >
            <FiSend className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}
