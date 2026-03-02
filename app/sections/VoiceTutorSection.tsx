'use client'

import React, { useState, useRef, useCallback, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import {
  FiMic,
  FiMicOff,
  FiPhoneOff,
  FiVolume2,
  FiVolumeX,
  FiGlobe,
  FiBookOpen,
  FiActivity,
  FiAlertCircle,
  FiLoader,
  FiCheck,
  FiArrowRight,
} from 'react-icons/fi'

const VOICE_AGENT_ID = '69a50028b804714191c768d2'
const SESSION_START_URL = 'https://voice-sip.studio.lyzr.ai/session/start'

type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error'

interface TranscriptEntry {
  id: string
  role: 'user' | 'assistant'
  text: string
  timestamp: Date
}

interface VoiceTutorSectionProps {
  onAgentActive: (id: string | null) => void
  sampleMode: boolean
}

const SAMPLE_TRANSCRIPT: TranscriptEntry[] = [
  {
    id: 's1',
    role: 'user',
    text: 'Can you solve 2x + 5 = 15?',
    timestamp: new Date(),
  },
  {
    id: 's2',
    role: 'assistant',
    text: 'Let me solve this step by step.\n\nStep 1: We start with the equation 2x + 5 = 15.\n\nStep 2: Subtract 5 from both sides.\n2x = 15 - 5\n2x = 10\n\nStep 3: Divide both sides by 2.\nx = 10 / 2\nx = 5\n\nFinal Answer: x = 5\n\nWould you like me to explain any step in more detail?',
    timestamp: new Date(),
  },
  {
    id: 's3',
    role: 'user',
    text: 'Now solve x^2 - 4x + 3 = 0',
    timestamp: new Date(),
  },
  {
    id: 's4',
    role: 'assistant',
    text: 'Let me factor this quadratic equation step by step.\n\nStep 1: We have x² - 4x + 3 = 0\n\nStep 2: Find two numbers that multiply to give 3 and add to give -4.\nThose numbers are -1 and -3 because:\n(-1) × (-3) = 3\n(-1) + (-3) = -4\n\nStep 3: Factor the equation.\n(x - 1)(x - 3) = 0\n\nStep 4: Set each factor equal to zero.\nx - 1 = 0  →  x = 1\nx - 3 = 0  →  x = 3\n\nFinal Answer: x = 1 or x = 3\n\nWould you like me to verify these solutions or explain the factoring method further?',
    timestamp: new Date(),
  },
]

/**
 * Format transcript text to detect and render:
 * - Step-by-step solutions
 * - Math expressions and equations
 * - Final answers
 * - Numbered lists
 * - Key terms
 */
function formatTranscriptText(text: string): React.ReactNode[] {
  if (!text) return []

  const lines = text.split('\n')
  const elements: React.ReactNode[] = []
  let i = 0

  for (const line of lines) {
    const trimmed = line.trim()
    const key = `line-${i++}`

    if (!trimmed) {
      elements.push(<div key={key} className="h-1.5" />)
      continue
    }

    // Final Answer line
    if (/^(Final\s+Answer|Answer|Solution|Result)\s*[:]/i.test(trimmed)) {
      const parts = trimmed.split(/:\s*(.+)/)
      elements.push(
        <div key={key} className="flex items-start gap-2 mt-3 mb-1 bg-green-50 border border-green-200 px-3 py-2">
          <FiCheck className="w-4 h-4 text-green-700 mt-0.5 flex-shrink-0" />
          <div>
            <span className="text-xs font-sans font-bold uppercase tracking-wider text-green-700">
              {parts[0]}:
            </span>
            {parts[1] && (
              <span className="ml-1.5 text-sm font-sans font-semibold text-green-900">
                {renderMathInline(parts[1])}
              </span>
            )}
          </div>
        </div>
      )
      continue
    }

    // Step lines
    const stepMatch = trimmed.match(/^(Step\s+\d+)\s*[:.]?\s*(.*)/i)
    if (stepMatch) {
      elements.push(
        <div key={key} className="flex items-start gap-2.5 mt-2.5 mb-0.5">
          <span className="inline-flex items-center justify-center w-6 h-6 border border-foreground/20 bg-secondary text-xs font-mono font-semibold flex-shrink-0 mt-0.5">
            {stepMatch[1].replace(/step\s*/i, '')}
          </span>
          <span className="text-sm font-sans pt-0.5" style={{ lineHeight: '1.7' }}>
            {renderMathInline(stepMatch[2])}
          </span>
        </div>
      )
      continue
    }

    // Numbered list items (1. 2. etc, but not step-like)
    const numMatch = trimmed.match(/^(\d+)\.\s+(.+)/)
    if (numMatch) {
      elements.push(
        <div key={key} className="flex items-start gap-2.5 mt-1.5 ml-1">
          <span className="text-xs font-mono text-muted-foreground font-semibold mt-1 flex-shrink-0 w-4 text-right">
            {numMatch[1]}.
          </span>
          <span className="text-sm font-sans" style={{ lineHeight: '1.7' }}>
            {renderMathInline(numMatch[2])}
          </span>
        </div>
      )
      continue
    }

    // Bullet points
    if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
      elements.push(
        <div key={key} className="flex items-start gap-2 mt-1 ml-2">
          <span className="w-1.5 h-1.5 bg-foreground/40 mt-2 flex-shrink-0" />
          <span className="text-sm font-sans" style={{ lineHeight: '1.7' }}>
            {renderMathInline(trimmed.slice(2))}
          </span>
        </div>
      )
      continue
    }

    // Equation-only lines (contains = and math-like content, short enough to be an equation)
    if (isEquationLine(trimmed)) {
      elements.push(
        <div key={key} className="my-1.5 ml-8 px-3 py-1.5 bg-secondary/60 border-l-2 border-foreground/20 font-mono text-sm">
          {renderMathInline(trimmed)}
        </div>
      )
      continue
    }

    // Regular text
    elements.push(
      <p key={key} className="text-sm font-sans" style={{ lineHeight: '1.7' }}>
        {renderMathInline(trimmed)}
      </p>
    )
  }

  return elements
}

/** Check if a line looks like a standalone equation */
function isEquationLine(line: string): boolean {
  if (line.length > 80) return false
  if (!/[=]/.test(line)) return false
  // Must have math-like characters beyond just words
  const mathChars = line.match(/[0-9x-zX-Z²³√πΣ∫+\-×÷=^(){}[\]/]/g)
  if (!mathChars || mathChars.length < 3) return false
  // Should not start with common sentence starters
  if (/^(the|a|an|it|we|i|so|let|this|that|when|if|as|for|to|in)/i.test(line)) return false
  return true
}

/** Render inline math notation in text */
function renderMathInline(text: string): React.ReactNode {
  if (!text) return null

  // Process the text to add formatting for math expressions
  const parts: React.ReactNode[] = []
  let remaining = text
  let partKey = 0

  // Pattern to find math-like expressions
  // Handles: x², x³, x^n, √x, fractions like a/b within math context
  while (remaining.length > 0) {
    // Superscript numbers: x2 or x² patterns
    const supMatch = remaining.match(/^(.*?)(\w)\^(\{[^}]+\}|\w+|[0-9])(.*)$/)
    if (supMatch) {
      if (supMatch[1]) {
        parts.push(<React.Fragment key={`p${partKey++}`}>{highlightKeyTerms(supMatch[1])}</React.Fragment>)
      }
      const exponent = supMatch[3].replace(/[{}]/g, '')
      parts.push(
        <span key={`p${partKey++}`} className="font-mono">
          {supMatch[2]}<sup className="text-xs">{exponent}</sup>
        </span>
      )
      remaining = supMatch[4]
      continue
    }

    // Unicode superscripts already in text (², ³)
    const uniSupMatch = remaining.match(/^(.*?)(\w)([²³⁴⁵⁶⁷⁸⁹⁰]+)(.*)$/)
    if (uniSupMatch) {
      if (uniSupMatch[1]) {
        parts.push(<React.Fragment key={`p${partKey++}`}>{highlightKeyTerms(uniSupMatch[1])}</React.Fragment>)
      }
      parts.push(
        <span key={`p${partKey++}`} className="font-mono">
          {uniSupMatch[2]}<sup className="text-xs">{uniSupMatch[3]}</sup>
        </span>
      )
      remaining = uniSupMatch[4]
      continue
    }

    // Square root: √(expr) or √expr
    const sqrtMatch = remaining.match(/^(.*?)√\(?([^)\s]+)\)?(.*)$/)
    if (sqrtMatch) {
      if (sqrtMatch[1]) {
        parts.push(<React.Fragment key={`p${partKey++}`}>{highlightKeyTerms(sqrtMatch[1])}</React.Fragment>)
      }
      parts.push(
        <span key={`p${partKey++}`} className="font-mono inline-flex items-baseline">
          <span className="text-base">√</span>
          <span className="border-t border-foreground px-0.5">{sqrtMatch[2]}</span>
        </span>
      )
      remaining = sqrtMatch[3]
      continue
    }

    // Arrow notation: -> or →
    const arrowMatch = remaining.match(/^(.*?)\s*(?:->|→)\s*(.*)$/)
    if (arrowMatch) {
      if (arrowMatch[1]) {
        parts.push(<React.Fragment key={`p${partKey++}`}>{highlightKeyTerms(arrowMatch[1])}</React.Fragment>)
      }
      parts.push(
        <FiArrowRight key={`p${partKey++}`} className="inline w-3.5 h-3.5 mx-1 text-muted-foreground" />
      )
      remaining = arrowMatch[2]
      continue
    }

    // No more math patterns, output the rest
    parts.push(<React.Fragment key={`p${partKey++}`}>{highlightKeyTerms(remaining)}</React.Fragment>)
    break
  }

  return <>{parts}</>
}

/** Highlight key terms like bold markers */
function highlightKeyTerms(text: string): React.ReactNode {
  if (!text) return null
  // Bold text with ** markers
  const boldParts = text.split(/\*\*([^*]+)\*\*/)
  if (boldParts.length > 1) {
    return (
      <>
        {boldParts.map((part, i) =>
          i % 2 === 1 ? (
            <strong key={i} className="font-semibold">{part}</strong>
          ) : (
            <React.Fragment key={i}>{part}</React.Fragment>
          )
        )}
      </>
    )
  }
  return text
}

export default function VoiceTutorSection({ onAgentActive, sampleMode }: VoiceTutorSectionProps) {
  const [status, setStatus] = useState<ConnectionStatus>('disconnected')
  const [isMuted, setIsMuted] = useState(false)
  const [isSpeakerOff, setIsSpeakerOff] = useState(false)
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([])
  const [currentThinking, setCurrentThinking] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [duration, setDuration] = useState(0)
  const [isAgentSpeaking, setIsAgentSpeaking] = useState(false)

  const wsRef = useRef<WebSocket | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const mediaStreamRef = useRef<MediaStream | null>(null)
  const processorRef = useRef<ScriptProcessorNode | null>(null)
  const sampleRateRef = useRef<number>(24000)
  const nextPlayTimeRef = useRef<number>(0)
  const durationIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const transcriptEndRef = useRef<HTMLDivElement>(null)
  const gainNodeRef = useRef<GainNode | null>(null)

  const displayTranscript = sampleMode && transcript.length === 0 ? SAMPLE_TRANSCRIPT : transcript

  useEffect(() => {
    if (transcriptEndRef.current) {
      transcriptEndRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [displayTranscript, currentThinking])

  useEffect(() => {
    return () => {
      disconnect()
    }
  }, [])

  const startDurationTimer = useCallback(() => {
    setDuration(0)
    durationIntervalRef.current = setInterval(() => {
      setDuration(prev => prev + 1)
    }, 1000)
  }, [])

  const stopDurationTimer = useCallback(() => {
    if (durationIntervalRef.current) {
      clearInterval(durationIntervalRef.current)
      durationIntervalRef.current = null
    }
  }, [])

  const formatDuration = (seconds: number): string => {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  }

  const float32ToBase64PCM16 = (float32Array: Float32Array): string => {
    const pcm16 = new Int16Array(float32Array.length)
    for (let i = 0; i < float32Array.length; i++) {
      const s = Math.max(-1, Math.min(1, float32Array[i]))
      pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff
    }
    const bytes = new Uint8Array(pcm16.buffer)
    let binary = ''
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i])
    }
    return btoa(binary)
  }

  const base64ToFloat32 = (base64: string, targetSampleRate: number): Float32Array => {
    const binary = atob(base64)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i)
    }
    const pcm16 = new Int16Array(bytes.buffer)
    const float32 = new Float32Array(pcm16.length)
    for (let i = 0; i < pcm16.length; i++) {
      float32[i] = pcm16[i] / 0x8000
    }
    return float32
  }

  const playAudioChunk = useCallback((base64Audio: string) => {
    if (isSpeakerOff || !audioContextRef.current) return

    const ctx = audioContextRef.current
    const float32 = base64ToFloat32(base64Audio, sampleRateRef.current)
    const audioBuffer = ctx.createBuffer(1, float32.length, sampleRateRef.current)
    audioBuffer.getChannelData(0).set(float32)

    const source = ctx.createBufferSource()
    source.buffer = audioBuffer

    // Connect to a silent gain node, NOT to destination (prevents mic echo / feedback loop)
    if (!gainNodeRef.current) {
      gainNodeRef.current = ctx.createGain()
      gainNodeRef.current.gain.value = 1.0
      gainNodeRef.current.connect(ctx.destination)
    }
    source.connect(gainNodeRef.current)

    // Schedule sequentially to avoid overlapping garbled speech
    const now = ctx.currentTime
    const startTime = Math.max(now, nextPlayTimeRef.current)
    source.start(startTime)
    nextPlayTimeRef.current = startTime + audioBuffer.duration

    setIsAgentSpeaking(true)
    source.onended = () => {
      if (ctx.currentTime >= nextPlayTimeRef.current - 0.05) {
        setIsAgentSpeaking(false)
      }
    }
  }, [isSpeakerOff])

  const connect = async () => {
    setStatus('connecting')
    setErrorMessage('')
    setTranscript([])
    setCurrentThinking('')
    onAgentActive(VOICE_AGENT_ID)

    try {
      // Step 1: Start session
      const res = await fetch(SESSION_START_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId: VOICE_AGENT_ID }),
      })

      if (!res.ok) {
        throw new Error(`Session start failed: ${res.status}`)
      }

      const data = await res.json()
      const wsUrl = data.wsUrl
      const serverSampleRate = data.audioConfig?.sampleRate || 24000
      sampleRateRef.current = serverSampleRate

      if (!wsUrl) {
        throw new Error('No WebSocket URL received from session start')
      }

      // Step 2: Set up audio context
      const audioContext = new AudioContext({ sampleRate: serverSampleRate })
      audioContextRef.current = audioContext
      nextPlayTimeRef.current = 0

      // Step 3: Get microphone access
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: serverSampleRate,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })
      mediaStreamRef.current = stream

      // Step 4: Connect WebSocket
      const ws = new WebSocket(wsUrl)
      wsRef.current = ws

      ws.onopen = () => {
        setStatus('connected')
        startDurationTimer()

        // Set up audio capture
        const source = audioContext.createMediaStreamSource(stream)
        const processor = audioContext.createScriptProcessor(4096, 1, 1)
        processorRef.current = processor

        processor.onaudioprocess = (e) => {
          if (isMuted || ws.readyState !== WebSocket.OPEN) return
          const inputData = e.inputBuffer.getChannelData(0)
          const base64 = float32ToBase64PCM16(inputData)
          ws.send(JSON.stringify({
            type: 'audio',
            audio: base64,
            sampleRate: serverSampleRate,
          }))
        }

        // Connect processor to a silent destination (not audioContext.destination to avoid echo)
        const silentGain = audioContext.createGain()
        silentGain.gain.value = 0
        silentGain.connect(audioContext.destination)
        source.connect(processor)
        processor.connect(silentGain)
      }

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data)

          if (msg.type === 'audio' && msg.audio) {
            playAudioChunk(msg.audio)
          } else if (msg.type === 'transcript') {
            const entry: TranscriptEntry = {
              id: Date.now().toString() + Math.random(),
              role: msg.role === 'user' ? 'user' : 'assistant',
              text: msg.text || msg.transcript || '',
              timestamp: new Date(),
            }
            if (entry.text.trim()) {
              setTranscript(prev => [...prev, entry])
            }
            setCurrentThinking('')
          } else if (msg.type === 'thinking') {
            setCurrentThinking(msg.text || msg.thinking || 'Thinking...')
          } else if (msg.type === 'clear') {
            setCurrentThinking('')
          } else if (msg.type === 'error') {
            setErrorMessage(msg.message || msg.error || 'Voice error occurred')
          }
        } catch {
          // non-JSON message, ignore
        }
      }

      ws.onerror = () => {
        setErrorMessage('WebSocket connection error')
        setStatus('error')
      }

      ws.onclose = () => {
        setStatus('disconnected')
        stopDurationTimer()
        onAgentActive(null)
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to connect')
      setStatus('error')
      onAgentActive(null)
    }
  }

  const disconnect = () => {
    if (wsRef.current) {
      wsRef.current.close()
      wsRef.current = null
    }
    if (processorRef.current) {
      processorRef.current.disconnect()
      processorRef.current = null
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(t => t.stop())
      mediaStreamRef.current = null
    }
    if (audioContextRef.current) {
      audioContextRef.current.close()
      audioContextRef.current = null
    }
    if (gainNodeRef.current) {
      gainNodeRef.current = null
    }
    stopDurationTimer()
    setStatus('disconnected')
    setIsAgentSpeaking(false)
    setCurrentThinking('')
    onAgentActive(null)
  }

  const toggleMute = () => {
    setIsMuted(prev => !prev)
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getAudioTracks().forEach(track => {
        track.enabled = isMuted
      })
    }
  }

  const toggleSpeaker = () => {
    setIsSpeakerOff(prev => !prev)
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = isSpeakerOff ? 1.0 : 0
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-border">
        <div>
          <h1 className="text-2xl font-serif font-bold tracking-tight" style={{ letterSpacing: '-0.02em' }}>
            Voice Tutor
          </h1>
          <p className="text-sm text-muted-foreground mt-1 font-sans" style={{ lineHeight: '1.7' }}>
            Speak with your AI tutor in any language
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="flex items-center gap-1.5 font-sans">
            <FiGlobe className="w-3 h-3" />
            Multilingual
          </Badge>
          {status === 'connected' && (
            <Badge variant="secondary" className="flex items-center gap-1.5 font-sans font-mono text-xs">
              <FiActivity className="w-3 h-3 text-green-600" />
              {formatDuration(duration)}
            </Badge>
          )}
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Transcript area */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {status === 'disconnected' && displayTranscript.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full text-center py-20">
              <div className="w-20 h-20 border border-border flex items-center justify-center mb-6">
                <FiMic className="w-8 h-8 text-muted-foreground" />
              </div>
              <h2 className="text-xl font-serif font-bold tracking-tight mb-2" style={{ letterSpacing: '-0.02em' }}>
                Voice Study Session
              </h2>
              <p className="text-muted-foreground text-sm max-w-md mb-2 font-sans" style={{ lineHeight: '1.7' }}>
                Start a voice conversation with your AI tutor. Ask it to solve math problems step by step,
                explain formulas, or discuss any academic subject. Speak in any language.
              </p>
              <div className="flex flex-wrap gap-2 mt-4 max-w-lg justify-center">
                {['Solve 2x + 5 = 15 step by step', 'Explain the quadratic formula', 'What is the derivative of x^3 + 2x?', 'Explain photosynthesis', 'Quiz me on chemistry'].map((suggestion) => (
                  <span
                    key={suggestion}
                    className="text-xs border border-border px-3 py-1.5 bg-card text-muted-foreground font-sans"
                  >
                    {suggestion}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Transcript entries */}
          {displayTranscript.map((entry) => (
            <div
              key={entry.id}
              className={cn('flex', entry.role === 'user' ? 'justify-end' : 'justify-start')}
            >
              <div className={cn('max-w-[85%]', entry.role === 'user' ? 'text-right' : '')}>
                <div className={cn('flex items-center gap-2 mb-1.5', entry.role === 'user' ? 'justify-end' : '')}>
                  {entry.role === 'assistant' && <FiBookOpen className="w-3.5 h-3.5 text-muted-foreground" />}
                  <span className="text-xs font-sans text-muted-foreground uppercase tracking-wider">
                    {entry.role === 'user' ? 'You' : 'Voice Tutor'}
                  </span>
                  {entry.role === 'user' && <FiMic className="w-3.5 h-3.5 text-muted-foreground" />}
                </div>
                <div
                  className={cn(
                    'border border-border p-4',
                    entry.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-card'
                  )}
                >
                  {entry.role === 'assistant' ? (
                    <div className="space-y-0">
                      {formatTranscriptText(entry.text)}
                    </div>
                  ) : (
                    <p className="text-sm font-sans" style={{ lineHeight: '1.7' }}>{entry.text}</p>
                  )}
                </div>
              </div>
            </div>
          ))}

          {/* Thinking indicator */}
          {currentThinking && (
            <div className="flex justify-start">
              <div className="max-w-[80%]">
                <div className="flex items-center gap-2 mb-1.5">
                  <FiBookOpen className="w-3.5 h-3.5 text-muted-foreground" />
                  <span className="text-xs font-sans text-muted-foreground uppercase tracking-wider">Voice Tutor</span>
                </div>
                <div className="border border-border bg-card p-4">
                  <div className="flex items-center gap-2">
                    <FiLoader className="w-3.5 h-3.5 text-muted-foreground animate-spin" />
                    <span className="text-sm text-muted-foreground font-sans italic">{currentThinking}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Agent speaking indicator */}
          {isAgentSpeaking && !currentThinking && status === 'connected' && (
            <div className="flex justify-start">
              <div className="flex items-center gap-2 text-sm text-muted-foreground font-sans">
                <div className="flex items-center gap-1">
                  <span className="w-1 h-3 bg-foreground/60 animate-pulse" style={{ animationDelay: '0ms' }} />
                  <span className="w-1 h-4 bg-foreground/60 animate-pulse" style={{ animationDelay: '150ms' }} />
                  <span className="w-1 h-2 bg-foreground/60 animate-pulse" style={{ animationDelay: '300ms' }} />
                  <span className="w-1 h-5 bg-foreground/60 animate-pulse" style={{ animationDelay: '100ms' }} />
                  <span className="w-1 h-3 bg-foreground/60 animate-pulse" style={{ animationDelay: '250ms' }} />
                </div>
                <span className="text-xs">Speaking...</span>
              </div>
            </div>
          )}

          <div ref={transcriptEndRef} />
        </div>

        {/* Error message */}
        {errorMessage && (
          <div className="mx-6 mb-3 border border-destructive bg-destructive/10 p-3 flex items-start gap-2">
            <FiAlertCircle className="w-4 h-4 text-destructive mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm text-destructive font-sans">{errorMessage}</p>
              <button
                onClick={() => setErrorMessage('')}
                className="text-xs text-destructive/70 underline mt-1 font-sans"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Controls bar */}
        <div className="border-t border-border px-6 py-5 bg-card">
          {status === 'disconnected' || status === 'error' ? (
            <div className="flex flex-col items-center gap-4">
              <Button
                onClick={connect}
                className="px-8 py-6 text-base font-sans flex items-center gap-3"
                size="lg"
              >
                <FiMic className="w-5 h-5" />
                Start Voice Session
              </Button>
              <p className="text-xs text-muted-foreground font-sans">
                Microphone access required. Your audio is processed in real-time.
              </p>
            </div>
          ) : status === 'connecting' ? (
            <div className="flex flex-col items-center gap-3">
              <div className="flex items-center gap-2 text-sm text-muted-foreground font-sans">
                <FiLoader className="w-4 h-4 animate-spin" />
                Connecting to voice tutor...
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center gap-4">
              {/* Mute button */}
              <Button
                variant={isMuted ? 'destructive' : 'outline'}
                size="lg"
                className="w-14 h-14 p-0"
                onClick={toggleMute}
                title={isMuted ? 'Unmute microphone' : 'Mute microphone'}
              >
                {isMuted ? <FiMicOff className="w-5 h-5" /> : <FiMic className="w-5 h-5" />}
              </Button>

              {/* End call button */}
              <Button
                variant="destructive"
                size="lg"
                className="w-16 h-16 p-0"
                onClick={disconnect}
                title="End voice session"
              >
                <FiPhoneOff className="w-6 h-6" />
              </Button>

              {/* Speaker button */}
              <Button
                variant={isSpeakerOff ? 'destructive' : 'outline'}
                size="lg"
                className="w-14 h-14 p-0"
                onClick={toggleSpeaker}
                title={isSpeakerOff ? 'Turn on speaker' : 'Turn off speaker'}
              >
                {isSpeakerOff ? <FiVolumeX className="w-5 h-5" /> : <FiVolume2 className="w-5 h-5" />}
              </Button>
            </div>
          )}
        </div>

        {/* Session info when connected */}
        {status === 'connected' && (
          <div className="px-6 py-2 bg-secondary/50 border-t border-border">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                  <span className="text-xs font-sans text-muted-foreground">Live</span>
                </div>
                <span className="text-xs font-sans text-muted-foreground">
                  {isMuted ? 'Microphone muted' : 'Listening...'}
                </span>
              </div>
              <span className="text-xs font-mono text-muted-foreground">{formatDuration(duration)}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
