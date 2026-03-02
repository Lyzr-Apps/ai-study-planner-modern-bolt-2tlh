'use client'

import React from 'react'
import { KnowledgeBaseUpload } from '@/components/KnowledgeBaseUpload'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { FiFileText } from 'react-icons/fi'

const RAG_ID = '69a4fd58f572c99c0ffc04e6'

interface MyNotesSectionProps {
  sampleMode: boolean
}

export default function MyNotesSection({ sampleMode }: MyNotesSectionProps) {
  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-6 py-4 border-b border-border">
        <h1 className="text-2xl font-serif font-bold tracking-tight" style={{ letterSpacing: '-0.02em' }}>My Notes</h1>
        <p className="text-sm text-muted-foreground mt-1" style={{ lineHeight: '1.7' }}>
          Upload your study materials to build your personal knowledge base. The AI will reference these when answering your questions.
        </p>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-6 py-6">
        <div className="max-w-2xl mx-auto space-y-6">
          {/* Upload card */}
          <Card className="border border-border shadow-none">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 border border-border flex items-center justify-center">
                  <FiFileText className="w-5 h-5 text-muted-foreground" />
                </div>
                <div>
                  <CardTitle className="text-lg font-serif tracking-tight" style={{ letterSpacing: '-0.02em' }}>Upload Study Materials</CardTitle>
                  <CardDescription className="font-sans" style={{ lineHeight: '1.7' }}>
                    Supported formats: PDF, DOCX, TXT
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <KnowledgeBaseUpload ragId={RAG_ID} />
            </CardContent>
          </Card>

          {/* Tips card */}
          <Card className="border border-border shadow-none">
            <CardHeader>
              <CardTitle className="text-base font-serif tracking-tight" style={{ letterSpacing: '-0.02em' }}>Tips for Better Results</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3 text-sm text-muted-foreground font-sans" style={{ lineHeight: '1.7' }}>
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 border border-border flex items-center justify-center text-xs font-mono flex-shrink-0 mt-0.5">1</span>
                  <span>Upload organized notes with clear headings for best AI comprehension.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 border border-border flex items-center justify-center text-xs font-mono flex-shrink-0 mt-0.5">2</span>
                  <span>Include key definitions, formulas, and concepts in your notes.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 border border-border flex items-center justify-center text-xs font-mono flex-shrink-0 mt-0.5">3</span>
                  <span>Upload multiple files across subjects to enable cross-topic questions.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 border border-border flex items-center justify-center text-xs font-mono flex-shrink-0 mt-0.5">4</span>
                  <span>Regularly update your notes as you study new material.</span>
                </li>
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
