'use client'

import React, { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { FiCheckSquare, FiPlay, FiArrowLeft, FiAward } from 'react-icons/fi'

import type { PlannerData } from './StudyPlannerSection'

interface RevisionTestsSectionProps {
  plannerData: PlannerData | null
  sampleMode: boolean
}

interface RevisionItem {
  id: string
  topic: string
  completed: boolean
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

function extractTopicsFromPracticeTests(text: string): string[] {
  if (!text) return []
  const lines = text.split('\n')
  const topics: string[] = []
  for (const line of lines) {
    const trimmed = line.trim()
    if (trimmed.startsWith('##') || trimmed.startsWith('**')) {
      const cleaned = trimmed.replace(/^#+\s*/, '').replace(/\*\*/g, '').trim()
      if (cleaned.length > 2 && cleaned.length < 80) {
        topics.push(cleaned)
      }
    }
  }
  return topics.length > 0 ? topics : ['General Review']
}

const SAMPLE_PRACTICE_TESTS = `## Biology - Cell Division
1. What are the main phases of mitosis?
2. How does meiosis differ from mitosis?
3. Describe the role of spindle fibers.

## Chemistry - Chemical Bonding
1. Define ionic bonding.
2. What is the difference between polar and nonpolar covalent bonds?
3. Explain electronegativity.

## Mathematics - Calculus
1. Find the derivative of f(x) = 3x^2 + 2x - 5.
2. Evaluate the integral of 2x dx.
3. State the fundamental theorem of calculus.`

export default function RevisionTestsSection({ plannerData, sampleMode }: RevisionTestsSectionProps) {
  const [testStarted, setTestStarted] = useState(false)
  const [currentTestContent, setCurrentTestContent] = useState('')
  const [currentTestTitle, setCurrentTestTitle] = useState('')
  const [revisionItems, setRevisionItems] = useState<RevisionItem[]>([])
  const prevTopicsRef = useRef<string>('')

  const practiceTests = sampleMode && !plannerData?.practice_tests
    ? SAMPLE_PRACTICE_TESTS
    : plannerData?.practice_tests || ''

  const topics = extractTopicsFromPracticeTests(practiceTests)
  const topicsKey = topics.join('|')

  // Initialize revision items from topics (via useEffect to avoid setState during render)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (topicsKey !== prevTopicsRef.current && topics.length > 0 && topics[0] !== 'General Review') {
      prevTopicsRef.current = topicsKey
      const items = topics.map((t, i) => ({
        id: `rev-${i}`,
        topic: t,
        completed: false,
      }))
      setRevisionItems(items)
    }
  }, [topicsKey])

  const completedCount = revisionItems.filter(r => r.completed).length
  const streak = revisionItems.length > 0
    ? Math.round((completedCount / revisionItems.length) * 100)
    : 0

  const toggleRevisionItem = (id: string) => {
    setRevisionItems(prev =>
      prev.map(item =>
        item.id === id ? { ...item, completed: !item.completed } : item
      )
    )
  }

  const startTest = (topic: string) => {
    setCurrentTestTitle(topic)
    // Extract the section for this topic
    if (practiceTests) {
      const sections = practiceTests.split(/(?=^##\s)/m)
      const found = sections.find(s => s.includes(topic))
      setCurrentTestContent(found || practiceTests)
    }
    setTestStarted(true)
  }

  const backToList = () => {
    setTestStarted(false)
    setCurrentTestContent('')
    setCurrentTestTitle('')
  }

  if (!practiceTests) {
    return (
      <div className="flex flex-col h-full">
        <div className="px-6 py-4 border-b border-border">
          <h1 className="text-2xl font-serif font-bold tracking-tight" style={{ letterSpacing: '-0.02em' }}>Revision & Tests</h1>
          <p className="text-sm text-muted-foreground mt-1" style={{ lineHeight: '1.7' }}>
            Practice tests and revision tracking based on your study plan.
          </p>
        </div>
        <div className="flex-1 flex items-center justify-center px-6">
          <div className="text-center max-w-md">
            <div className="w-16 h-16 border border-border flex items-center justify-center mx-auto mb-6">
              <FiCheckSquare className="w-7 h-7 text-muted-foreground" />
            </div>
            <h2 className="text-xl font-serif font-bold tracking-tight mb-2" style={{ letterSpacing: '-0.02em' }}>No tests yet</h2>
            <p className="text-sm text-muted-foreground" style={{ lineHeight: '1.7' }}>
              Generate a study plan first in the Study Planner section. Practice tests and revision checklists will appear here automatically.
            </p>
          </div>
        </div>
      </div>
    )
  }

  if (testStarted) {
    return (
      <div className="flex flex-col h-full">
        <div className="px-6 py-4 border-b border-border">
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" onClick={backToList}>
              <FiArrowLeft className="w-4 h-4 mr-1" /> Back
            </Button>
            <div>
              <h1 className="text-xl font-serif font-bold tracking-tight" style={{ letterSpacing: '-0.02em' }}>{currentTestTitle}</h1>
              <p className="text-xs text-muted-foreground mt-0.5">Practice test</p>
            </div>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-6">
          <Card className="border border-border shadow-none max-w-3xl mx-auto">
            <CardContent className="pt-6">
              <div
                className="text-sm font-sans"
                style={{ lineHeight: '1.7' }}
                dangerouslySetInnerHTML={{ __html: renderMarkdown(currentTestContent) }}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-6 py-4 border-b border-border">
        <h1 className="text-2xl font-serif font-bold tracking-tight" style={{ letterSpacing: '-0.02em' }}>Revision & Tests</h1>
        <p className="text-sm text-muted-foreground mt-1" style={{ lineHeight: '1.7' }}>
          Practice tests and revision tracking based on your study plan.
        </p>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-5xl mx-auto">
          {/* Left: Test cards */}
          <div className="space-y-4">
            <h2 className="text-lg font-serif font-bold tracking-tight" style={{ letterSpacing: '-0.02em' }}>Practice Tests</h2>
            {topics.map((topic, i) => (
              <Card key={i} className="border border-border shadow-none">
                <CardContent className="pt-4 pb-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="text-sm font-semibold font-sans">{topic}</h3>
                      <div className="flex items-center gap-2 mt-2">
                        <Badge variant="outline" className="text-xs font-sans">
                          {i % 3 === 0 ? 'Hard' : i % 3 === 1 ? 'Medium' : 'Easy'}
                        </Badge>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => startTest(topic)}
                      className="flex items-center gap-1 font-sans text-xs"
                    >
                      <FiPlay className="w-3 h-3" /> Start
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Right: Revision tracker */}
          <div className="space-y-4">
            <h2 className="text-lg font-serif font-bold tracking-tight" style={{ letterSpacing: '-0.02em' }}>Revision Tracker</h2>

            {/* Streak / Progress */}
            <Card className="border border-border shadow-none">
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 border border-border flex items-center justify-center">
                    <FiAward className="w-6 h-6 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-2xl font-serif font-bold tracking-tight">{streak}%</p>
                    <p className="text-xs text-muted-foreground font-sans">
                      {completedCount} of {revisionItems.length} topics completed
                    </p>
                  </div>
                </div>
                {revisionItems.length > 0 && (
                  <div className="mt-3 w-full h-2 bg-muted">
                    <div
                      className="h-full bg-foreground transition-all duration-300"
                      style={{ width: `${streak}%` }}
                    />
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Topic checklist */}
            <Card className="border border-border shadow-none">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-sans font-semibold">Topic Checklist</CardTitle>
              </CardHeader>
              <CardContent>
                {revisionItems.length > 0 ? (
                  <div className="space-y-2">
                    {revisionItems.map((item) => (
                      <label
                        key={item.id}
                        className="flex items-center gap-3 py-1.5 cursor-pointer group"
                      >
                        <Checkbox
                          checked={item.completed}
                          onCheckedChange={() => toggleRevisionItem(item.id)}
                        />
                        <span className={`text-sm font-sans ${item.completed ? 'line-through text-muted-foreground' : ''}`}>
                          {item.topic}
                        </span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground font-sans" style={{ lineHeight: '1.7' }}>
                    Topics will appear here based on your practice tests.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}
