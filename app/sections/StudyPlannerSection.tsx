'use client'

import React, { useState } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Separator } from '@/components/ui/separator'
import { FiCalendar, FiPlus, FiX, FiLoader, FiRefreshCw } from 'react-icons/fi'

const STUDY_PLANNER_AGENT_ID = '69a4fd7b6f8bdb5f8163f980'

export interface PlannerData {
  timetable: string
  revision_schedule: string
  practice_tests: string
  daily_reminders: string
  study_tips: string
}

interface StudyPlannerSectionProps {
  plannerData: PlannerData | null
  onPlannerData: (data: PlannerData) => void
  onAgentActive: (id: string | null) => void
  sampleMode: boolean
}

interface SubjectTag {
  name: string
  priority: 'high' | 'medium' | 'low'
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

const PRIORITY_COLORS: Record<string, string> = {
  high: 'bg-destructive text-destructive-foreground',
  medium: 'bg-secondary text-secondary-foreground',
  low: 'bg-muted text-muted-foreground',
}

export default function StudyPlannerSection({ plannerData, onPlannerData, onAgentActive, sampleMode }: StudyPlannerSectionProps) {
  const [subjects, setSubjects] = useState<SubjectTag[]>([])
  const [subjectInput, setSubjectInput] = useState('')
  const [subjectPriority, setSubjectPriority] = useState<'high' | 'medium' | 'low'>('medium')
  const [hoursPerDay, setHoursPerDay] = useState('')
  const [studyTimes, setStudyTimes] = useState<string[]>([])
  const [examDate, setExamDate] = useState('')
  const [weakTopics, setWeakTopics] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const addSubject = () => {
    const trimmed = subjectInput.trim()
    if (!trimmed) return
    if (subjects.some(s => s.name.toLowerCase() === trimmed.toLowerCase())) return
    setSubjects(prev => [...prev, { name: trimmed, priority: subjectPriority }])
    setSubjectInput('')
  }

  const removeSubject = (name: string) => {
    setSubjects(prev => prev.filter(s => s.name !== name))
  }

  const toggleStudyTime = (time: string) => {
    setStudyTimes(prev =>
      prev.includes(time) ? prev.filter(t => t !== time) : [...prev, time]
    )
  }

  const handleGenerate = async () => {
    if (subjects.length === 0) {
      setError('Please add at least one subject.')
      return
    }
    setError('')
    setLoading(true)
    onAgentActive(STUDY_PLANNER_AGENT_ID)

    const subjectList = subjects.map(s => `${s.name} (priority: ${s.priority})`).join(', ')
    const times = studyTimes.length > 0 ? studyTimes.join(', ') : 'flexible'
    const message = `Create a comprehensive study plan with the following details:
Subjects: ${subjectList}
Available study hours per day: ${hoursPerDay || '4'}
Preferred study times: ${times}
${examDate ? `Exam date: ${examDate}` : 'No specific exam date'}
${weakTopics ? `Weak topics that need extra attention: ${weakTopics}` : ''}

Please generate:
1. A weekly study timetable
2. A day-by-day revision schedule
3. Practice test questions with answers for each subject
4. Daily study reminders
5. Personalized study tips`

    try {
      const result = await callAIAgent(message, STUDY_PLANNER_AGENT_ID)
      if (result.success && result.response?.result) {
        const data: PlannerData = {
          timetable: result.response.result.timetable || '',
          revision_schedule: result.response.result.revision_schedule || '',
          practice_tests: result.response.result.practice_tests || '',
          daily_reminders: result.response.result.daily_reminders || '',
          study_tips: result.response.result.study_tips || '',
        }
        onPlannerData(data)
      } else {
        setError(result.error || result.response?.message || 'Failed to generate study plan.')
      }
    } catch {
      setError('Network error. Please try again.')
    }

    setLoading(false)
    onAgentActive(null)
  }

  const handleSubjectKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      addSubject()
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-6 py-4 border-b border-border">
        <h1 className="text-2xl font-serif font-bold tracking-tight" style={{ letterSpacing: '-0.02em' }}>Study Planner</h1>
        <p className="text-sm text-muted-foreground mt-1" style={{ lineHeight: '1.7' }}>
          Configure your subjects, availability, and goals to generate a personalized study plan.
        </p>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-6 py-6">
        <div className="max-w-3xl mx-auto space-y-6">
          {/* Input form */}
          <Card className="border border-border shadow-none">
            <CardHeader>
              <CardTitle className="text-lg font-serif tracking-tight flex items-center gap-2" style={{ letterSpacing: '-0.02em' }}>
                <FiCalendar className="w-5 h-5" /> Plan Configuration
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Subjects */}
              <div className="space-y-2">
                <Label className="font-sans text-sm font-semibold">Subjects</Label>
                <div className="flex gap-2">
                  <Input
                    value={subjectInput}
                    onChange={(e) => setSubjectInput(e.target.value)}
                    onKeyDown={handleSubjectKeyDown}
                    placeholder="Add a subject..."
                    className="flex-1 font-sans text-sm"
                  />
                  <select
                    value={subjectPriority}
                    onChange={(e) => setSubjectPriority(e.target.value as 'high' | 'medium' | 'low')}
                    className="border border-border bg-background px-3 py-2 text-sm font-sans"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                  <Button variant="outline" onClick={addSubject} className="px-3">
                    <FiPlus className="w-4 h-4" />
                  </Button>
                </div>
                {subjects.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {subjects.map((s) => (
                      <Badge key={s.name} variant="outline" className="flex items-center gap-1 font-sans py-1">
                        <span className={`w-2 h-2 rounded-full ${s.priority === 'high' ? 'bg-destructive' : s.priority === 'medium' ? 'bg-foreground' : 'bg-muted-foreground'}`} />
                        {s.name}
                        <button onClick={() => removeSubject(s.name)} className="ml-1 hover:text-destructive">
                          <FiX className="w-3 h-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              <Separator />

              {/* Hours per day */}
              <div className="space-y-2">
                <Label className="font-sans text-sm font-semibold">Available hours per day</Label>
                <Input
                  type="number"
                  min="1"
                  max="16"
                  value={hoursPerDay}
                  onChange={(e) => setHoursPerDay(e.target.value)}
                  placeholder="e.g. 4"
                  className="w-32 font-sans text-sm"
                />
              </div>

              {/* Preferred study times */}
              <div className="space-y-2">
                <Label className="font-sans text-sm font-semibold">Preferred study times</Label>
                <div className="flex gap-4">
                  {['Morning', 'Afternoon', 'Evening'].map((time) => (
                    <label key={time} className="flex items-center gap-2 cursor-pointer">
                      <Checkbox
                        checked={studyTimes.includes(time.toLowerCase())}
                        onCheckedChange={() => toggleStudyTime(time.toLowerCase())}
                      />
                      <span className="text-sm font-sans">{time}</span>
                    </label>
                  ))}
                </div>
              </div>

              <Separator />

              {/* Exam date */}
              <div className="space-y-2">
                <Label className="font-sans text-sm font-semibold">Exam date</Label>
                <Input
                  type="date"
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                  className="w-48 font-sans text-sm"
                />
              </div>

              {/* Weak topics */}
              <div className="space-y-2">
                <Label className="font-sans text-sm font-semibold">Weak topics (optional)</Label>
                <Textarea
                  value={weakTopics}
                  onChange={(e) => setWeakTopics(e.target.value)}
                  placeholder="List topics you find challenging, separated by commas..."
                  className="font-sans text-sm"
                  style={{ lineHeight: '1.7' }}
                  rows={3}
                />
              </div>

              {error && (
                <p className="text-sm text-destructive font-sans">{error}</p>
              )}

              <Button
                onClick={handleGenerate}
                disabled={loading || subjects.length === 0}
                className="w-full font-sans"
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <FiLoader className="w-4 h-4 animate-spin" /> Generating Plan...
                  </span>
                ) : plannerData ? (
                  <span className="flex items-center gap-2">
                    <FiRefreshCw className="w-4 h-4" /> Regenerate Plan
                  </span>
                ) : (
                  'Generate Study Plan'
                )}
              </Button>
            </CardContent>
          </Card>

          {/* Results */}
          {plannerData && (
            <Card className="border border-border shadow-none">
              <CardHeader>
                <CardTitle className="text-lg font-serif tracking-tight" style={{ letterSpacing: '-0.02em' }}>Your Study Plan</CardTitle>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue="timetable">
                  <TabsList className="w-full flex">
                    <TabsTrigger value="timetable" className="flex-1 font-sans text-xs">Timetable</TabsTrigger>
                    <TabsTrigger value="revision" className="flex-1 font-sans text-xs">Revision</TabsTrigger>
                    <TabsTrigger value="reminders" className="flex-1 font-sans text-xs">Reminders</TabsTrigger>
                    <TabsTrigger value="tips" className="flex-1 font-sans text-xs">Tips</TabsTrigger>
                  </TabsList>

                  <TabsContent value="timetable" className="mt-4">
                    {plannerData.timetable ? (
                      <div
                        className="text-sm font-sans"
                        style={{ lineHeight: '1.7' }}
                        dangerouslySetInnerHTML={{ __html: renderMarkdown(plannerData.timetable) }}
                      />
                    ) : (
                      <p className="text-sm text-muted-foreground">No timetable data available.</p>
                    )}
                  </TabsContent>

                  <TabsContent value="revision" className="mt-4">
                    {plannerData.revision_schedule ? (
                      <div
                        className="text-sm font-sans"
                        style={{ lineHeight: '1.7' }}
                        dangerouslySetInnerHTML={{ __html: renderMarkdown(plannerData.revision_schedule) }}
                      />
                    ) : (
                      <p className="text-sm text-muted-foreground">No revision schedule available.</p>
                    )}
                  </TabsContent>

                  <TabsContent value="reminders" className="mt-4">
                    {plannerData.daily_reminders ? (
                      <div
                        className="text-sm font-sans"
                        style={{ lineHeight: '1.7' }}
                        dangerouslySetInnerHTML={{ __html: renderMarkdown(plannerData.daily_reminders) }}
                      />
                    ) : (
                      <p className="text-sm text-muted-foreground">No reminders available.</p>
                    )}
                  </TabsContent>

                  <TabsContent value="tips" className="mt-4">
                    {plannerData.study_tips ? (
                      <div
                        className="text-sm font-sans"
                        style={{ lineHeight: '1.7' }}
                        dangerouslySetInnerHTML={{ __html: renderMarkdown(plannerData.study_tips) }}
                      />
                    ) : (
                      <p className="text-sm text-muted-foreground">No study tips available.</p>
                    )}
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
