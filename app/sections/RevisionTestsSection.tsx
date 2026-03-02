'use client'

import React, { useState, useEffect, useRef } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { getDocuments } from '@/lib/ragKnowledgeBase'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Separator } from '@/components/ui/separator'
import {
  FiCheckSquare,
  FiPlay,
  FiArrowLeft,
  FiAward,
  FiFileText,
  FiLoader,
  FiRefreshCw,
  FiZap,
  FiAlertCircle,
  FiChevronRight,
  FiEye,
  FiEyeOff,
  FiBookOpen,
} from 'react-icons/fi'

import type { PlannerData } from './StudyPlannerSection'

const STUDY_HELPER_AGENT_ID = '69a4fd686f8bdb5f8163f97e'
const RAG_ID = '69a4fd58f572c99c0ffc04e6'

interface RevisionTestsSectionProps {
  plannerData: PlannerData | null
  sampleMode: boolean
  onAgentActive: (id: string | null) => void
}

interface RevisionItem {
  id: string
  topic: string
  completed: boolean
}

interface GeneratedTest {
  id: string
  topic: string
  difficulty: 'Easy' | 'Medium' | 'Hard'
  questions: ParsedQuestion[]
  rawContent: string
  generatedAt: Date
  source: 'pdf' | 'planner'
}

interface ParsedQuestion {
  id: string
  question: string
  options: string[]
  correctAnswer: string
  explanation: string
  userAnswer: string
  revealed: boolean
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

function parseQuestionsFromMarkdown(text: string): ParsedQuestion[] {
  if (!text) return []
  const questions: ParsedQuestion[] = []
  const lines = text.split('\n')
  let currentQuestion = ''
  let currentOptions: string[] = []
  let currentAnswer = ''
  let currentExplanation = ''
  let qIndex = 0

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()

    // Detect question lines (numbered: 1. , Q1:, etc.)
    const qMatch = line.match(/^(?:Q?\d+[\.\)\:]|#{1,3}\s*(?:Question|Q)\s*\d+)/i)
    if (qMatch || (line.match(/^\d+\.\s+\S/) && !line.match(/^[a-d]\)/i))) {
      // Save previous question if exists
      if (currentQuestion) {
        questions.push({
          id: `q-${qIndex}`,
          question: currentQuestion,
          options: currentOptions.length > 0 ? currentOptions : [],
          correctAnswer: currentAnswer,
          explanation: currentExplanation,
          userAnswer: '',
          revealed: false,
        })
        qIndex++
      }
      currentQuestion = line.replace(/^(?:Q?\d+[\.\)\:]\s*|#{1,3}\s*(?:Question|Q)\s*\d+[\.\)\:]*\s*)/i, '').trim()
      currentOptions = []
      currentAnswer = ''
      currentExplanation = ''
      continue
    }

    // Detect options (a), b), A., B., etc.)
    const optMatch = line.match(/^[a-dA-D][\.\)]\s*(.+)/)
    if (optMatch && currentQuestion) {
      currentOptions.push(line)
      continue
    }

    // Detect answer line
    const ansMatch = line.match(/^(?:\*\*)?(?:Answer|Correct|Solution)[\s\:]*(?:\*\*)?(.+)/i)
    if (ansMatch && currentQuestion) {
      currentAnswer = ansMatch[1].replace(/\*\*/g, '').trim()
      continue
    }

    // Detect explanation
    const expMatch = line.match(/^(?:\*\*)?(?:Explanation|Reason|Why)[\s\:]*(?:\*\*)?(.+)/i)
    if (expMatch && currentQuestion) {
      currentExplanation = expMatch[1].replace(/\*\*/g, '').trim()
      continue
    }

    // Append to explanation if we already have an answer
    if (currentAnswer && line && currentQuestion && !line.startsWith('#')) {
      currentExplanation += (currentExplanation ? ' ' : '') + line
    }
  }

  // Push last question
  if (currentQuestion) {
    questions.push({
      id: `q-${qIndex}`,
      question: currentQuestion,
      options: currentOptions.length > 0 ? currentOptions : [],
      correctAnswer: currentAnswer,
      explanation: currentExplanation,
      userAnswer: '',
      revealed: false,
    })
  }

  return questions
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
a) Prophase, Metaphase, Anaphase, Telophase
b) G1, S, G2, M
c) Interphase, Division, Cytokinesis
d) None of the above
Answer: a) Prophase, Metaphase, Anaphase, Telophase
Explanation: Mitosis consists of four main phases: Prophase (chromosomes condense), Metaphase (align at center), Anaphase (separate), and Telophase (nuclear membranes reform).

2. How does meiosis differ from mitosis in terms of daughter cells?
Answer: Meiosis produces 4 haploid cells while mitosis produces 2 diploid cells.
Explanation: Meiosis involves two rounds of division resulting in four genetically unique haploid cells, whereas mitosis involves one division producing two identical diploid cells.

3. What is the role of spindle fibers during cell division?
Answer: Spindle fibers attach to chromosomes at the centromere and pull them apart to opposite poles of the cell.
Explanation: Made of microtubules, spindle fibers are essential for the proper segregation of chromosomes during both mitosis and meiosis.

## Chemistry - Chemical Bonding
1. What is the main difference between ionic and covalent bonds?
a) Ionic bonds share electrons; covalent bonds transfer electrons
b) Ionic bonds transfer electrons; covalent bonds share electrons
c) Both share electrons equally
d) There is no difference
Answer: b) Ionic bonds transfer electrons; covalent bonds share electrons
Explanation: In ionic bonding, electrons are transferred from one atom to another creating ions. In covalent bonding, electrons are shared between atoms.

2. Define electronegativity and explain its role in bonding.
Answer: Electronegativity is an atom's ability to attract shared electrons. Higher differences in electronegativity between atoms lead to more polar or ionic bonds.
Explanation: Pauling scale measures electronegativity. Differences > 1.7 typically indicate ionic bonds, while < 1.7 indicates covalent bonds.

## Mathematics - Calculus Basics
1. Find the derivative of f(x) = 3x^2 + 2x - 5.
Answer: f'(x) = 6x + 2
Explanation: Using the power rule, the derivative of x^n is nx^(n-1). So 3(2)x^1 + 2(1)x^0 - 0 = 6x + 2.

2. What is the integral of 2x dx?
Answer: x^2 + C
Explanation: The integral of x^n is x^(n+1)/(n+1) + C. So the integral of 2x is 2(x^2/2) + C = x^2 + C.`

export default function RevisionTestsSection({ plannerData, sampleMode, onAgentActive }: RevisionTestsSectionProps) {
  // State
  const [activeTab, setActiveTab] = useState<'auto' | 'planner'>('auto')
  const [generatedTests, setGeneratedTests] = useState<GeneratedTest[]>([])
  const [activeTest, setActiveTest] = useState<GeneratedTest | null>(null)
  const [revisionItems, setRevisionItems] = useState<RevisionItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [docCount, setDocCount] = useState(0)
  const [questionCount, setQuestionCount] = useState('10')
  const [difficulty, setDifficulty] = useState<'mixed' | 'easy' | 'medium' | 'hard'>('mixed')
  const [topicFocus, setTopicFocus] = useState('')

  const prevTopicsRef = useRef<string>('')

  // Fetch document count on mount
  useEffect(() => {
    async function fetchDocs() {
      try {
        const res = await getDocuments(RAG_ID)
        if (res.success && Array.isArray(res.documents)) {
          setDocCount(res.documents.length)
        }
      } catch {
        // silent
      }
    }
    fetchDocs()
  }, [])

  // Planner-based revision items
  const practiceTests = sampleMode && !plannerData?.practice_tests
    ? SAMPLE_PRACTICE_TESTS
    : plannerData?.practice_tests || ''

  const plannerTopics = extractTopicsFromPracticeTests(practiceTests)
  const topicsKey = plannerTopics.join('|')

  useEffect(() => {
    if (topicsKey !== prevTopicsRef.current && plannerTopics.length > 0 && plannerTopics[0] !== 'General Review') {
      prevTopicsRef.current = topicsKey
      const items = plannerTopics.map((t, i) => ({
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

  // Auto-generate tests from PDFs
  const handleAutoGenerate = async () => {
    if (docCount === 0 && !sampleMode) {
      setError('Please upload study notes first in the My Notes section.')
      return
    }

    setError('')
    setLoading(true)
    onAgentActive(STUDY_HELPER_AGENT_ID)

    const numQuestions = parseInt(questionCount) || 10
    const difficultyInstruction = difficulty === 'mixed'
      ? 'Include a mix of easy, medium, and hard questions.'
      : `Make all questions ${difficulty} difficulty.`
    const topicInstruction = topicFocus.trim()
      ? `Focus specifically on these topics: ${topicFocus.trim()}`
      : 'Cover all major topics from the uploaded notes'

    const message = `Based on my uploaded study notes, generate a comprehensive practice test with exactly ${numQuestions} questions.

${topicInstruction}.
${difficultyInstruction}

IMPORTANT FORMAT: For each question, use this exact format:
## [Topic Name]

1. [Question text]
a) [Option A]
b) [Option B]
c) [Option C]
d) [Option D]
Answer: [correct answer letter and text]
Explanation: [brief explanation why this is correct]

2. [Next question...]

Include multiple choice questions where possible. Group questions by topic with ## headers.
Make questions test real understanding, not just memorization.
Include both conceptual questions and application-based problems.`

    try {
      const result = await callAIAgent(message, STUDY_HELPER_AGENT_ID)

      if (result.success && result.response?.result) {
        const answer = result.response.result.answer || result.response.result.text || result.response?.message || ''

        if (answer) {
          const parsedQuestions = parseQuestionsFromMarkdown(answer)
          const topics = extractTopicsFromPracticeTests(answer)

          const newTest: GeneratedTest = {
            id: `test-${Date.now()}`,
            topic: topicFocus.trim() || 'All Topics from Notes',
            difficulty: difficulty === 'mixed' ? 'Medium' : (difficulty.charAt(0).toUpperCase() + difficulty.slice(1)) as 'Easy' | 'Medium' | 'Hard',
            questions: parsedQuestions,
            rawContent: answer,
            generatedAt: new Date(),
            source: 'pdf',
          }

          setGeneratedTests(prev => [newTest, ...prev])

          // Also update revision items from the new test topics
          if (topics.length > 0 && topics[0] !== 'General Review') {
            const newRevItems = topics.map((t, i) => ({
              id: `auto-rev-${Date.now()}-${i}`,
              topic: t,
              completed: false,
            }))
            setRevisionItems(prev => {
              const existingTopics = new Set(prev.map(r => r.topic))
              const uniqueNew = newRevItems.filter(r => !existingTopics.has(r.topic))
              return [...prev, ...uniqueNew]
            })
          }
        } else {
          setError('The agent returned an empty response. Please try again.')
        }
      } else {
        setError(result.error || result.response?.message || 'Failed to generate tests. Please try again.')
      }
    } catch {
      setError('Network error. Please check your connection and try again.')
    }

    setLoading(false)
    onAgentActive(null)
  }

  // Start an interactive test
  const startTest = (test: GeneratedTest) => {
    // Reset user answers
    const resetQuestions = test.questions.map(q => ({
      ...q,
      userAnswer: '',
      revealed: false,
    }))
    setActiveTest({ ...test, questions: resetQuestions })
  }

  // Start a planner-based test
  const startPlannerTest = (topic: string) => {
    if (!practiceTests) return
    const sections = practiceTests.split(/(?=^##\s)/m)
    const found = sections.find(s => s.includes(topic))
    const content = found || practiceTests
    const parsedQuestions = parseQuestionsFromMarkdown(content)

    const test: GeneratedTest = {
      id: `planner-${Date.now()}`,
      topic,
      difficulty: 'Medium',
      questions: parsedQuestions,
      rawContent: content,
      generatedAt: new Date(),
      source: 'planner',
    }
    startTest(test)
  }

  const handleAnswer = (questionId: string, answer: string) => {
    if (!activeTest) return
    setActiveTest(prev => {
      if (!prev) return prev
      return {
        ...prev,
        questions: prev.questions.map(q =>
          q.id === questionId ? { ...q, userAnswer: answer } : q
        ),
      }
    })
  }

  const revealAnswer = (questionId: string) => {
    if (!activeTest) return
    setActiveTest(prev => {
      if (!prev) return prev
      return {
        ...prev,
        questions: prev.questions.map(q =>
          q.id === questionId ? { ...q, revealed: true } : q
        ),
      }
    })
  }

  const revealAllAnswers = () => {
    if (!activeTest) return
    setActiveTest(prev => {
      if (!prev) return prev
      return {
        ...prev,
        questions: prev.questions.map(q => ({ ...q, revealed: true })),
      }
    })
  }

  const getScore = (): { correct: number; total: number; answered: number } => {
    if (!activeTest) return { correct: 0, total: 0, answered: 0 }
    const answered = activeTest.questions.filter(q => q.userAnswer.trim()).length
    const correct = activeTest.questions.filter(q => {
      if (!q.userAnswer.trim() || !q.correctAnswer.trim()) return false
      const ua = q.userAnswer.toLowerCase().trim()
      const ca = q.correctAnswer.toLowerCase().trim()
      return ca.includes(ua) || ua.includes(ca) || ua.charAt(0) === ca.charAt(0)
    }).length
    return { correct, total: activeTest.questions.length, answered }
  }

  // Active test view
  if (activeTest) {
    const score = getScore()
    const allRevealed = activeTest.questions.every(q => q.revealed)

    return (
      <div className="flex flex-col h-full">
        <div className="px-6 py-4 border-b border-border">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button variant="outline" size="sm" onClick={() => setActiveTest(null)}>
                <FiArrowLeft className="w-4 h-4 mr-1" /> Back
              </Button>
              <div>
                <h1 className="text-xl font-serif font-bold tracking-tight" style={{ letterSpacing: '-0.02em' }}>
                  {activeTest.topic}
                </h1>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-xs text-muted-foreground font-sans">
                    {activeTest.questions.length} questions
                  </span>
                  <Badge variant="outline" className="text-xs font-sans">{activeTest.difficulty}</Badge>
                  <Badge variant={activeTest.source === 'pdf' ? 'default' : 'secondary'} className="text-xs font-sans">
                    {activeTest.source === 'pdf' ? 'From Notes' : 'From Planner'}
                  </Badge>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {score.answered > 0 && (
                <span className="text-sm font-sans text-muted-foreground">
                  Score: {score.correct}/{score.answered}
                </span>
              )}
              <Button variant="outline" size="sm" onClick={revealAllAnswers} disabled={allRevealed}>
                <FiEye className="w-3.5 h-3.5 mr-1" /> Reveal All
              </Button>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6">
          <div className="max-w-3xl mx-auto space-y-6">
            {activeTest.questions.map((q, idx) => (
              <Card key={q.id} className="border border-border shadow-none">
                <CardContent className="pt-5 pb-5">
                  <div className="flex items-start gap-3 mb-4">
                    <span className="w-8 h-8 border border-border flex items-center justify-center text-sm font-mono font-semibold flex-shrink-0">
                      {idx + 1}
                    </span>
                    <p className="text-sm font-sans font-medium pt-1" style={{ lineHeight: '1.7' }}>
                      {q.question}
                    </p>
                  </div>

                  {/* Options */}
                  {q.options.length > 0 ? (
                    <div className="ml-11 space-y-2 mb-4">
                      {q.options.map((opt, oi) => {
                        const optLetter = opt.charAt(0).toLowerCase()
                        const isSelected = q.userAnswer.toLowerCase().startsWith(optLetter)
                        const isCorrect = q.revealed && q.correctAnswer.toLowerCase().startsWith(optLetter)
                        return (
                          <button
                            key={oi}
                            onClick={() => handleAnswer(q.id, opt)}
                            className={`w-full text-left px-3 py-2 text-sm font-sans border transition-colors ${
                              isCorrect
                                ? 'border-green-600 bg-green-50 text-green-800'
                                : isSelected
                                  ? 'border-foreground bg-secondary'
                                  : 'border-border hover:bg-secondary/50'
                            }`}
                          >
                            {opt}
                          </button>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="ml-11 mb-4">
                      <Input
                        value={q.userAnswer}
                        onChange={(e) => handleAnswer(q.id, e.target.value)}
                        placeholder="Type your answer..."
                        className="font-sans text-sm"
                      />
                    </div>
                  )}

                  {/* Reveal / Answer section */}
                  <div className="ml-11">
                    {!q.revealed ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => revealAnswer(q.id)}
                        className="text-xs font-sans"
                      >
                        <FiEye className="w-3 h-3 mr-1" /> Show Answer
                      </Button>
                    ) : (
                      <div className="border border-border bg-secondary/30 p-3 space-y-1.5">
                        {q.correctAnswer && (
                          <div className="flex items-start gap-2">
                            <span className="text-xs font-sans font-semibold uppercase tracking-wider text-green-700 mt-0.5">Answer:</span>
                            <span className="text-sm font-sans">{q.correctAnswer}</span>
                          </div>
                        )}
                        {q.explanation && (
                          <div className="flex items-start gap-2">
                            <span className="text-xs font-sans font-semibold uppercase tracking-wider text-muted-foreground mt-0.5">Why:</span>
                            <span className="text-sm font-sans text-muted-foreground" style={{ lineHeight: '1.7' }}>{q.explanation}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}

            {/* Score summary at bottom */}
            {allRevealed && score.answered > 0 && (
              <Card className="border border-border shadow-none">
                <CardContent className="pt-5 pb-5">
                  <div className="text-center">
                    <h3 className="text-lg font-serif font-bold tracking-tight mb-1">Test Complete</h3>
                    <p className="text-3xl font-serif font-bold tracking-tight mb-2">
                      {score.correct}/{score.total}
                    </p>
                    <p className="text-sm text-muted-foreground font-sans">
                      {score.correct === score.total
                        ? 'Perfect score -- excellent work!'
                        : score.correct >= score.total * 0.7
                          ? 'Great job -- keep practicing!'
                          : 'Review the explanations and try again.'}
                    </p>
                    <Button
                      variant="outline"
                      className="mt-4 font-sans"
                      onClick={() => startTest(activeTest)}
                    >
                      <FiRefreshCw className="w-4 h-4 mr-1" /> Retake Test
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Fallback: show raw markdown if no questions parsed */}
            {activeTest.questions.length === 0 && activeTest.rawContent && (
              <Card className="border border-border shadow-none">
                <CardContent className="pt-6">
                  <div
                    className="text-sm font-sans"
                    style={{ lineHeight: '1.7' }}
                    dangerouslySetInnerHTML={{ __html: renderMarkdown(activeTest.rawContent) }}
                  />
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    )
  }

  // Main list view
  return (
    <div className="flex flex-col h-full">
      <div className="px-6 py-4 border-b border-border">
        <h1 className="text-2xl font-serif font-bold tracking-tight" style={{ letterSpacing: '-0.02em' }}>
          Revision & Tests
        </h1>
        <p className="text-sm text-muted-foreground mt-1 font-sans" style={{ lineHeight: '1.7' }}>
          Auto-generate practice tests from your uploaded PDFs or view tests from your study plan.
        </p>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-6">
        <div className="max-w-5xl mx-auto space-y-6">
          {/* Auto-generate from PDF card */}
          <Card className="border-2 border-foreground/20 shadow-none">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-serif tracking-tight flex items-center gap-2" style={{ letterSpacing: '-0.02em' }}>
                <FiZap className="w-5 h-5" /> Auto-Generate Tests from Notes
              </CardTitle>
              <p className="text-sm text-muted-foreground font-sans" style={{ lineHeight: '1.7' }}>
                The AI reads your uploaded PDFs and creates practice tests automatically.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-2 mb-1">
                <Badge variant="outline" className="flex items-center gap-1.5 font-sans text-xs">
                  <FiFileText className="w-3 h-3" />
                  {docCount} note{docCount !== 1 ? 's' : ''} uploaded
                </Badge>
                {docCount === 0 && !sampleMode && (
                  <span className="text-xs text-destructive font-sans">Upload notes first in My Notes</span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label className="font-sans text-xs font-semibold">Number of Questions</Label>
                  <Input
                    type="number"
                    min="3"
                    max="25"
                    value={questionCount}
                    onChange={(e) => setQuestionCount(e.target.value)}
                    className="font-sans text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="font-sans text-xs font-semibold">Difficulty</Label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
                    className="w-full border border-border bg-background px-3 py-2 text-sm font-sans h-10"
                  >
                    <option value="mixed">Mixed</option>
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label className="font-sans text-xs font-semibold">Topic Focus (optional)</Label>
                  <Input
                    value={topicFocus}
                    onChange={(e) => setTopicFocus(e.target.value)}
                    placeholder="e.g. Cell division"
                    className="font-sans text-sm"
                  />
                </div>
              </div>

              {error && (
                <div className="flex items-start gap-2 text-sm text-destructive font-sans border border-destructive/30 bg-destructive/5 p-3">
                  <FiAlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <Button
                onClick={handleAutoGenerate}
                disabled={loading || (docCount === 0 && !sampleMode)}
                className="w-full font-sans"
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <FiLoader className="w-4 h-4 animate-spin" /> Analyzing your notes and generating questions...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <FiZap className="w-4 h-4" /> Generate Test from My Notes
                  </span>
                )}
              </Button>
            </CardContent>
          </Card>

          {/* Two-column layout: tests and tracker */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left: Generated tests + Planner tests */}
            <div className="lg:col-span-2 space-y-4">
              <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'auto' | 'planner')}>
                <TabsList className="w-full flex">
                  <TabsTrigger value="auto" className="flex-1 font-sans text-xs">
                    From Notes ({generatedTests.length})
                  </TabsTrigger>
                  <TabsTrigger value="planner" className="flex-1 font-sans text-xs">
                    From Study Plan ({plannerTopics[0] !== 'General Review' ? plannerTopics.length : 0})
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="auto" className="mt-4 space-y-3">
                  {generatedTests.length === 0 ? (
                    <div className="text-center py-12 border border-border">
                      <FiBookOpen className="w-10 h-10 mx-auto mb-3 text-muted-foreground" />
                      <p className="text-sm text-muted-foreground font-sans" style={{ lineHeight: '1.7' }}>
                        No tests generated yet. Use the form above to<br />auto-generate practice tests from your uploaded notes.
                      </p>
                    </div>
                  ) : (
                    generatedTests.map((test) => (
                      <Card key={test.id} className="border border-border shadow-none">
                        <CardContent className="pt-4 pb-4">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <h3 className="text-sm font-semibold font-sans">{test.topic}</h3>
                              <div className="flex items-center gap-2 mt-1.5">
                                <Badge variant="outline" className="text-xs font-sans">{test.difficulty}</Badge>
                                <Badge variant="default" className="text-xs font-sans">
                                  <FiFileText className="w-3 h-3 mr-1" /> From Notes
                                </Badge>
                                <span className="text-xs text-muted-foreground font-sans">
                                  {test.questions.length} questions
                                </span>
                              </div>
                              <p className="text-xs text-muted-foreground font-sans mt-1">
                                Generated {test.generatedAt.toLocaleTimeString()}
                              </p>
                            </div>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => startTest(test)}
                              className="flex items-center gap-1 font-sans text-xs"
                            >
                              <FiPlay className="w-3 h-3" /> Start
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  )}
                </TabsContent>

                <TabsContent value="planner" className="mt-4 space-y-3">
                  {!practiceTests ? (
                    <div className="text-center py-12 border border-border">
                      <FiCheckSquare className="w-10 h-10 mx-auto mb-3 text-muted-foreground" />
                      <p className="text-sm text-muted-foreground font-sans" style={{ lineHeight: '1.7' }}>
                        Generate a study plan first in the Study Planner section.<br />Practice tests will appear here automatically.
                      </p>
                    </div>
                  ) : (
                    plannerTopics.map((topic, i) => (
                      <Card key={i} className="border border-border shadow-none">
                        <CardContent className="pt-4 pb-4">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <h3 className="text-sm font-semibold font-sans">{topic}</h3>
                              <div className="flex items-center gap-2 mt-1.5">
                                <Badge variant="outline" className="text-xs font-sans">
                                  {i % 3 === 0 ? 'Hard' : i % 3 === 1 ? 'Medium' : 'Easy'}
                                </Badge>
                                <Badge variant="secondary" className="text-xs font-sans">From Planner</Badge>
                              </div>
                            </div>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => startPlannerTest(topic)}
                              className="flex items-center gap-1 font-sans text-xs"
                            >
                              <FiPlay className="w-3 h-3" /> Start
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  )}
                </TabsContent>
              </Tabs>
            </div>

            {/* Right: Revision tracker */}
            <div className="space-y-4">
              <h2 className="text-lg font-serif font-bold tracking-tight" style={{ letterSpacing: '-0.02em' }}>Revision Tracker</h2>

              {/* Progress */}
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
                      Generate tests to populate the revision checklist.
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
