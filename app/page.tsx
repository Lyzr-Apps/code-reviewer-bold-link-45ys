'use client'

import React, { useState, useCallback, useEffect } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from '@/components/ui/collapsible'
import {
  VscCode,
  VscBug,
  VscWarning,
  VscInfo,
  VscCheck,
  VscLightbulb,
  VscSearch,
  VscTrash,
  VscChevronDown,
  VscChevronUp,
  VscFile,
  VscShield,
  VscSymbolColor,
  VscDashboard,
  VscHistory,
  VscListFlat,
  VscPlay,
  VscRefresh,
  VscClose,
  VscEye,
  VscFeedback,
  VscTarget,
  VscPulse,
  VscArrowLeft,
} from 'react-icons/vsc'

// --- Constants ---
const AGENT_ID = '69936359777b6c1c03678ecc'
const STORAGE_KEY = 'codereview_history'
const MAX_HISTORY = 20

// --- Types ---
interface ReviewIssue {
  severity?: string
  category?: string
  file?: string
  line?: number
  title?: string
  description?: string
  suggestion?: string
  code_snippet?: string
}

interface ReviewResult {
  overall_score?: number
  summary?: string
  total_issues?: number
  critical_issues?: number
  warning_issues?: number
  info_issues?: number
  issues?: ReviewIssue[]
  strengths?: string[]
  recommendations?: string[]
}

interface ReviewHistoryItem {
  id: string
  timestamp: string
  input: string
  score: number
  totalIssues: number
  criticalIssues: number
  summary: string
  fullResult: ReviewResult
}

// --- Focus Options ---
const focusOptions: { value: string; label: string; desc: string }[] = [
  { value: 'full', label: 'Full Review', desc: 'Comprehensive analysis' },
  { value: 'bugs', label: 'Bugs Only', desc: 'Runtime errors & bugs' },
  { value: 'style', label: 'Style Only', desc: 'Code formatting & style' },
  { value: 'security', label: 'Security Only', desc: 'Vulnerabilities & safety' },
]

const focusMap: Record<string, string> = {
  full: 'Perform a full comprehensive code review.',
  bugs: 'Focus primarily on bug detection and potential runtime errors.',
  style: 'Focus primarily on style compliance and code formatting.',
  security: 'Focus primarily on security vulnerabilities and safety issues.',
}

// --- Sample Data ---
const sampleResult: ReviewResult = {
  overall_score: 6.5,
  summary: 'The codebase demonstrates **solid architectural patterns** with good separation of concerns. However, there are several areas that need improvement including error handling, input validation, and potential security vulnerabilities in the authentication module.\n\n### Key Findings\n- Missing input sanitization in 3 API endpoints\n- Inconsistent error handling patterns across services\n- Good use of TypeScript generics and type guards',
  total_issues: 12,
  critical_issues: 2,
  warning_issues: 5,
  info_issues: 5,
  issues: [
    {
      severity: 'critical',
      category: 'security',
      file: 'src/auth/login.ts',
      line: 42,
      title: 'SQL Injection Vulnerability',
      description: 'User input is directly interpolated into a SQL query string without proper sanitization or parameterized queries.',
      suggestion: 'Use parameterized queries or an ORM to prevent SQL injection attacks.',
      code_snippet: 'const query = `SELECT * FROM users WHERE email = \'${userEmail}\'`;',
    },
    {
      severity: 'critical',
      category: 'bug',
      file: 'src/services/payment.ts',
      line: 128,
      title: 'Race Condition in Payment Processing',
      description: 'The payment status check and update are not atomic, which could lead to double-charging users under concurrent requests.',
      suggestion: 'Wrap the check-and-update in a database transaction with proper locking.',
      code_snippet: 'const status = await getPaymentStatus(id);\nif (status === "pending") {\n  await updatePayment(id, "completed");\n}',
    },
    {
      severity: 'warning',
      category: 'performance',
      file: 'src/api/products.ts',
      line: 56,
      title: 'N+1 Query Pattern Detected',
      description: 'Each product in the list triggers a separate database query to fetch its category, resulting in potentially hundreds of queries.',
      suggestion: 'Use eager loading or a JOIN query to fetch products and categories in a single query.',
      code_snippet: 'products.forEach(async (p) => {\n  p.category = await fetchCategory(p.categoryId);\n});',
    },
    {
      severity: 'warning',
      category: 'anti-pattern',
      file: 'src/utils/helpers.ts',
      line: 15,
      title: 'Deeply Nested Callbacks',
      description: 'The function contains 5 levels of nested callbacks, making it difficult to read and maintain.',
      suggestion: 'Refactor using async/await pattern or break into smaller composable functions.',
      code_snippet: 'getData((err, data) => {\n  process(data, (err2, result) => {\n    save(result, (err3) => { ... });\n  });\n});',
    },
    {
      severity: 'warning',
      category: 'style',
      file: 'src/components/Dashboard.tsx',
      line: 89,
      title: 'Inconsistent Naming Convention',
      description: 'Mixed camelCase and snake_case variable naming within the same component.',
      suggestion: 'Adopt a consistent naming convention throughout the project, preferably camelCase for TypeScript.',
      code_snippet: 'const user_name = props.userName;\nconst userAge = props.user_age;',
    },
    {
      severity: 'info',
      category: 'style',
      file: 'src/index.ts',
      line: 3,
      title: 'Missing JSDoc Comments',
      description: 'Public API functions lack documentation comments, making it harder for consumers to understand usage.',
      suggestion: 'Add JSDoc comments with @param and @returns tags for all exported functions.',
      code_snippet: 'export function processOrder(order: Order): Result { ... }',
    },
    {
      severity: 'warning',
      category: 'security',
      file: 'src/middleware/cors.ts',
      line: 12,
      title: 'Overly Permissive CORS Configuration',
      description: 'CORS is configured to allow all origins with credentials, which could expose the API to cross-site attacks.',
      suggestion: 'Restrict CORS origins to known trusted domains.',
      code_snippet: 'app.use(cors({ origin: "*", credentials: true }));',
    },
    {
      severity: 'warning',
      category: 'performance',
      file: 'src/api/search.ts',
      line: 34,
      title: 'Missing Database Index',
      description: 'Full table scan detected on the search endpoint. The queried columns lack proper indexing.',
      suggestion: 'Add composite index on (name, category, status) columns.',
      code_snippet: 'SELECT * FROM items WHERE name LIKE ? AND category = ? AND status = ?',
    },
    {
      severity: 'info',
      category: 'style',
      file: 'src/types/index.ts',
      line: 1,
      title: 'Consider Using Enums for Status Values',
      description: 'Status values are defined as string literals spread across multiple files.',
      suggestion: 'Create a central enum or const object for status values to prevent typos.',
      code_snippet: 'type Status = "active" | "inactive" | "pending" | "archived";',
    },
    {
      severity: 'info',
      category: 'bug',
      file: 'src/utils/date.ts',
      line: 22,
      title: 'Timezone-naive Date Comparison',
      description: 'Date comparisons do not account for timezone differences, which could cause off-by-one errors.',
      suggestion: 'Use a library like date-fns-tz or dayjs with timezone support.',
      code_snippet: 'const isExpired = new Date(expiry) < new Date();',
    },
    {
      severity: 'info',
      category: 'anti-pattern',
      file: 'src/services/user.ts',
      line: 67,
      title: 'Magic Numbers in Business Logic',
      description: 'Hardcoded numeric values in the subscription tier logic make the code difficult to understand.',
      suggestion: 'Extract magic numbers into named constants with descriptive names.',
      code_snippet: 'if (user.tier >= 3 && user.credits > 500) { ... }',
    },
    {
      severity: 'info',
      category: 'performance',
      file: 'src/hooks/useData.ts',
      line: 14,
      title: 'Missing Memoization',
      description: 'The computed value is recalculated on every render despite having stable dependencies.',
      suggestion: 'Wrap the computation in useMemo with appropriate dependencies.',
      code_snippet: 'const filtered = data.filter(d => d.active).sort((a,b) => a.name.localeCompare(b.name));',
    },
  ],
  strengths: [
    'Well-structured TypeScript types with proper generics usage',
    'Consistent project directory structure following domain-driven design',
    'Good test coverage for core business logic (85%+)',
    'Effective use of middleware pattern for cross-cutting concerns',
    'Clear separation between data access and business logic layers',
  ],
  recommendations: [
    'Implement input validation middleware using a library like Zod or Joi for all API endpoints',
    'Add centralized error handling with proper error codes and user-friendly messages',
    'Set up database migration tooling and add indexes for frequently queried columns',
    'Configure stricter ESLint rules to enforce consistent coding patterns',
    'Add integration tests for critical user flows (authentication, payments)',
    'Consider implementing rate limiting on public API endpoints',
  ],
}

// --- Markdown Renderer ---
function formatInline(text: string): React.ReactNode {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) {
    const codeParts = text.split(/`(.*?)`/g)
    if (codeParts.length === 1) return text
    return codeParts.map((part, i) =>
      i % 2 === 1 ? (
        <code key={i} className="rounded bg-gray-800 px-1.5 py-0.5 text-xs font-mono text-indigo-300">{part}</code>
      ) : (
        <React.Fragment key={i}>{part}</React.Fragment>
      )
    )
  }
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold text-gray-100">{part}</strong>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  )
}

function renderMarkdown(text: string): React.ReactNode {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1 text-gray-200">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1 text-gray-200">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2 text-gray-100">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm text-gray-300">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm text-gray-300">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm text-gray-300">{formatInline(line)}</p>
      })}
    </div>
  )
}

// --- Helper: Score color ---
function getScoreColor(score: number): { bg: string; text: string; ring: string; label: string } {
  if (score >= 9) return { bg: 'bg-emerald-500/20', text: 'text-emerald-400', ring: 'ring-emerald-500/40', label: 'Excellent' }
  if (score >= 7) return { bg: 'bg-blue-500/20', text: 'text-blue-400', ring: 'ring-blue-500/40', label: 'Good' }
  if (score >= 4) return { bg: 'bg-amber-500/20', text: 'text-amber-400', ring: 'ring-amber-500/40', label: 'Needs Work' }
  return { bg: 'bg-red-500/20', text: 'text-red-400', ring: 'ring-red-500/40', label: 'Poor' }
}

// --- Helper: Severity styling ---
function getSeverityStyle(severity: string): { bg: string; text: string; border: string; icon: React.ReactNode } {
  const s = (severity ?? '').toLowerCase()
  if (s === 'critical') return { bg: 'bg-red-500/10', text: 'text-red-400', border: 'border-red-500/30', icon: <VscBug className="w-4 h-4" /> }
  if (s === 'warning') return { bg: 'bg-amber-500/10', text: 'text-amber-400', border: 'border-amber-500/30', icon: <VscWarning className="w-4 h-4" /> }
  return { bg: 'bg-blue-500/10', text: 'text-blue-400', border: 'border-blue-500/30', icon: <VscInfo className="w-4 h-4" /> }
}

// --- Helper: Category styling ---
function getCategoryColor(category: string): string {
  const c = (category ?? '').toLowerCase()
  if (c === 'security') return 'bg-purple-500/20 text-purple-400 border-purple-500/30'
  if (c === 'bug') return 'bg-red-500/20 text-red-400 border-red-500/30'
  if (c === 'performance') return 'bg-orange-500/20 text-orange-400 border-orange-500/30'
  if (c === 'style') return 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30'
  if (c === 'anti-pattern') return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'
  return 'bg-gray-500/20 text-gray-400 border-gray-500/30'
}

// --- localStorage Helpers ---
function loadHistory(): ReviewHistoryItem[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveHistory(items: ReviewHistoryItem[]): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_HISTORY)))
  } catch {
    // storage full or unavailable
  }
}

// --- Score Ring Component ---
function ScoreRing({ score, size = 140 }: { score: number; size?: number }) {
  const scoreColor = getScoreColor(score)
  const radius = (size - 16) / 2
  const circumference = 2 * Math.PI * radius
  const filled = (score / 10) * circumference
  const dashOffset = circumference - filled

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="rgb(31 41 55)" strokeWidth="8" />
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" className={cn('transition-all duration-1000', score >= 9 ? 'stroke-emerald-500' : score >= 7 ? 'stroke-blue-500' : score >= 4 ? 'stroke-amber-500' : 'stroke-red-500')} strokeWidth="8" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={dashOffset} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={cn('text-3xl font-bold', scoreColor.text)}>{score.toFixed(1)}</span>
        <span className={cn('text-xs font-medium mt-0.5', scoreColor.text)}>{scoreColor.label}</span>
      </div>
    </div>
  )
}

// --- Issue Card Component ---
function IssueCard({ issue, index }: { issue: ReviewIssue; index: number }) {
  const [isOpen, setIsOpen] = useState(false)
  const severity = getSeverityStyle(issue?.severity ?? 'info')
  const categoryClass = getCategoryColor(issue?.category ?? '')

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <div className={cn('rounded-lg border transition-all duration-200', severity.border, isOpen ? 'bg-gray-900/80' : 'bg-gray-900/40 hover:bg-gray-900/60')}>
        <CollapsibleTrigger asChild>
          <button className="w-full flex items-start gap-3 p-4 text-left" type="button">
            <div className={cn('mt-0.5 p-1.5 rounded-md', severity.bg)}>
              {severity.icon}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <Badge className={cn('text-[10px] uppercase tracking-wider border', severity.bg, severity.text, severity.border)}>{issue?.severity ?? 'info'}</Badge>
                <Badge className={cn('text-[10px] uppercase tracking-wider border', categoryClass)}>{issue?.category ?? 'general'}</Badge>
                {issue?.file && (
                  <span className="text-xs text-gray-500 font-mono flex items-center gap-1">
                    <VscFile className="w-3 h-3" />
                    {issue.file}{issue?.line != null ? `:${issue.line}` : ''}
                  </span>
                )}
              </div>
              <h4 className="text-sm font-semibold text-gray-200">{issue?.title ?? 'Untitled Issue'}</h4>
            </div>
            <div className="mt-1 text-gray-500">
              {isOpen ? <VscChevronUp className="w-4 h-4" /> : <VscChevronDown className="w-4 h-4" />}
            </div>
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="px-4 pb-4 space-y-3">
            <Separator className="bg-gray-800" />
            {issue?.description && (
              <div>
                <p className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-1">Description</p>
                <p className="text-sm text-gray-300">{issue.description}</p>
              </div>
            )}
            {issue?.suggestion && (
              <div className="rounded-md bg-indigo-500/10 border border-indigo-500/20 p-3">
                <p className="text-xs font-medium text-indigo-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                  <VscLightbulb className="w-3 h-3" /> Suggestion
                </p>
                <p className="text-sm text-indigo-200">{issue.suggestion}</p>
              </div>
            )}
            {issue?.code_snippet && (
              <div>
                <p className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-1">Code</p>
                <pre className="rounded-md bg-gray-950 border border-gray-800 p-3 overflow-x-auto">
                  <code className="text-xs font-mono text-gray-300 whitespace-pre">{issue.code_snippet}</code>
                </pre>
              </div>
            )}
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  )
}

// --- Loading Skeleton ---
function ReviewSkeleton() {
  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center gap-4">
        <Skeleton className="h-32 w-32 rounded-full bg-gray-800" />
        <div className="space-y-3 flex-1">
          <Skeleton className="h-6 w-48 bg-gray-800" />
          <Skeleton className="h-4 w-72 bg-gray-800" />
          <Skeleton className="h-4 w-60 bg-gray-800" />
        </div>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-24 rounded-lg bg-gray-800" />
        ))}
      </div>
      <div className="space-y-3">
        <Skeleton className="h-4 w-full bg-gray-800" />
        <Skeleton className="h-4 w-5/6 bg-gray-800" />
        <Skeleton className="h-4 w-4/6 bg-gray-800" />
      </div>
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-20 rounded-lg bg-gray-800" />
        ))}
      </div>
    </div>
  )
}

// --- Main Page ---
export default function Page() {
  // --- State ---
  const [userInput, setUserInput] = useState('')
  const [selectedFocus, setSelectedFocus] = useState('full')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reviewResult, setReviewResult] = useState<ReviewResult | null>(null)
  const [activeTab, setActiveTab] = useState('overview')
  const [showSampleData, setShowSampleData] = useState(false)
  const [history, setHistory] = useState<ReviewHistoryItem[]>([])
  const [viewingHistoryItem, setViewingHistoryItem] = useState<ReviewHistoryItem | null>(null)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // Filter state for issues tab
  const [severityFilter, setSeverityFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')

  // Load history on mount
  useEffect(() => {
    setHistory(loadHistory())
  }, [])

  // Determine which result to display
  const displayResult: ReviewResult | null = viewingHistoryItem
    ? viewingHistoryItem.fullResult
    : showSampleData
      ? sampleResult
      : reviewResult

  // --- Handlers ---
  const handleSubmitReview = useCallback(async () => {
    if (!userInput.trim()) return

    setLoading(true)
    setError(null)
    setReviewResult(null)
    setViewingHistoryItem(null)
    setActiveTab('overview')
    setActiveAgentId(AGENT_ID)

    const message = `${focusMap[selectedFocus] || focusMap['full']}\n\nPlease review the following:\n\n${userInput}`

    try {
      const result = await callAIAgent(message, AGENT_ID)
      setActiveAgentId(null)

      if (result.success) {
        const data = result?.response?.result as ReviewResult | undefined
        if (data) {
          const parsed: ReviewResult = {
            overall_score: typeof data.overall_score === 'number' ? data.overall_score : 0,
            summary: typeof data.summary === 'string' ? data.summary : '',
            total_issues: typeof data.total_issues === 'number' ? data.total_issues : 0,
            critical_issues: typeof data.critical_issues === 'number' ? data.critical_issues : 0,
            warning_issues: typeof data.warning_issues === 'number' ? data.warning_issues : 0,
            info_issues: typeof data.info_issues === 'number' ? data.info_issues : 0,
            issues: Array.isArray(data.issues) ? data.issues : [],
            strengths: Array.isArray(data.strengths) ? data.strengths : [],
            recommendations: Array.isArray(data.recommendations) ? data.recommendations : [],
          }
          setReviewResult(parsed)

          // Save to history
          const newItem: ReviewHistoryItem = {
            id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
            timestamp: new Date().toISOString(),
            input: userInput,
            score: parsed.overall_score ?? 0,
            totalIssues: parsed.total_issues ?? 0,
            criticalIssues: parsed.critical_issues ?? 0,
            summary: parsed.summary ?? '',
            fullResult: parsed,
          }
          const updatedHistory = [newItem, ...history].slice(0, MAX_HISTORY)
          setHistory(updatedHistory)
          saveHistory(updatedHistory)
        } else {
          setError('Received an empty response from the agent. Please try again.')
        }
      } else {
        setError(result?.error ?? result?.response?.message ?? 'An error occurred during the review. Please try again.')
      }
    } catch (err) {
      setActiveAgentId(null)
      setError(err instanceof Error ? err.message : 'An unexpected error occurred.')
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }, [userInput, selectedFocus, history])

  const handleClearHistory = useCallback(() => {
    setHistory([])
    saveHistory([])
  }, [])

  const handleViewHistoryItem = useCallback((item: ReviewHistoryItem) => {
    setViewingHistoryItem(item)
    setActiveTab('overview')
    setShowSampleData(false)
  }, [])

  const handleBackFromHistory = useCallback(() => {
    setViewingHistoryItem(null)
  }, [])

  // Compute filtered issues
  const allIssues = Array.isArray(displayResult?.issues) ? displayResult.issues : []
  const filteredIssues = allIssues.filter((issue) => {
    const sev = (issue?.severity ?? '').toLowerCase()
    const cat = (issue?.category ?? '').toLowerCase()
    if (severityFilter !== 'all' && sev !== severityFilter) return false
    if (categoryFilter !== 'all' && cat !== categoryFilter) return false
    return true
  })

  // Derive unique categories from current issues
  const allCategories = Array.from(new Set(allIssues.map((i) => (i?.category ?? '').toLowerCase()).filter(Boolean)))

  const strengths = Array.isArray(displayResult?.strengths) ? displayResult.strengths : []
  const recommendations = Array.isArray(displayResult?.recommendations) ? displayResult.recommendations : []

  // Has results to show
  const hasResults = displayResult !== null

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      {/* Header */}
      <header className="border-b border-gray-800 bg-gray-950/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-indigo-500/20 border border-indigo-500/30">
              <VscCode className="w-6 h-6 text-indigo-400" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-100">CodeReview AI</h1>
              <p className="text-xs text-gray-500">Automated Pull Request Analysis</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Label htmlFor="sample-toggle" className="text-xs text-gray-500 cursor-pointer">Sample Data</Label>
            <Switch
              id="sample-toggle"
              checked={showSampleData}
              onCheckedChange={(checked) => {
                setShowSampleData(checked)
                if (checked) {
                  setViewingHistoryItem(null)
                }
              }}
              className="data-[state=checked]:bg-indigo-600"
            />
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Input Section */}
        <Card className="bg-gray-900 border-gray-800">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2 text-gray-200">
              <VscSearch className="w-4 h-4 text-indigo-400" />
              Submit Code for Review
            </CardTitle>
            <CardDescription className="text-gray-500">
              Paste a GitHub PR link or a code snippet / diff to analyze
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              placeholder={"Paste a GitHub PR URL (e.g. https://github.com/owner/repo/pull/123)\n\nOr paste a code snippet or diff to review:\n\n```\nfunction example() {\n  // your code here\n}\n```"}
              rows={8}
              className="bg-gray-950 border-gray-800 text-gray-200 placeholder:text-gray-600 font-mono text-sm resize-y focus:ring-indigo-500/40 focus:border-indigo-500/40"
              disabled={loading}
            />
            <div className="flex flex-col sm:flex-row items-start sm:items-end gap-4">
              <div className="w-full sm:w-64">
                <Label className="text-xs text-gray-400 mb-1.5 block">Review Focus</Label>
                <Select value={selectedFocus} onValueChange={setSelectedFocus} disabled={loading}>
                  <SelectTrigger className="bg-gray-950 border-gray-800 text-gray-200 focus:ring-indigo-500/40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-gray-900 border-gray-800">
                    {focusOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value} className="text-gray-200 focus:bg-gray-800 focus:text-gray-100">
                        <span className="flex items-center gap-2">
                          {opt.value === 'full' && <VscDashboard className="w-3.5 h-3.5 text-indigo-400" />}
                          {opt.value === 'bugs' && <VscBug className="w-3.5 h-3.5 text-red-400" />}
                          {opt.value === 'style' && <VscSymbolColor className="w-3.5 h-3.5 text-cyan-400" />}
                          {opt.value === 'security' && <VscShield className="w-3.5 h-3.5 text-purple-400" />}
                          {opt.label}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button
                onClick={handleSubmitReview}
                disabled={loading || !userInput.trim()}
                className="bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50 w-full sm:w-auto"
                size="lg"
              >
                {loading ? (
                  <>
                    <Spinner className="w-4 h-4 mr-2" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <VscPlay className="w-4 h-4 mr-1" />
                    Review Code
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Error State */}
        {error && !loading && (
          <Card className="bg-red-500/10 border-red-500/30">
            <CardContent className="py-4 flex items-center gap-3">
              <div className="p-2 rounded-lg bg-red-500/20">
                <VscWarning className="w-5 h-5 text-red-400" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium text-red-300">Review Failed</p>
                <p className="text-xs text-red-400/80 mt-0.5">{error}</p>
              </div>
              <Button variant="outline" size="sm" onClick={handleSubmitReview} className="border-red-500/30 text-red-300 hover:bg-red-500/10 hover:text-red-200">
                <VscRefresh className="w-3.5 h-3.5 mr-1" />
                Retry
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Loading State */}
        {loading && (
          <Card className="bg-gray-900 border-gray-800">
            <CardHeader className="pb-2">
              <div className="flex items-center gap-3">
                <Spinner className="w-5 h-5 text-indigo-400" />
                <CardTitle className="text-base text-gray-200">Analyzing your code...</CardTitle>
              </div>
              <CardDescription className="text-gray-500">This may take a moment depending on the complexity of the code</CardDescription>
            </CardHeader>
            <CardContent>
              <ReviewSkeleton />
            </CardContent>
          </Card>
        )}

        {/* Viewing History Banner */}
        {viewingHistoryItem && (
          <Card className="bg-indigo-500/10 border-indigo-500/30">
            <CardContent className="py-3 flex items-center gap-3">
              <VscHistory className="w-4 h-4 text-indigo-400" />
              <div className="flex-1">
                <p className="text-sm text-indigo-300">
                  Viewing past review from {new Date(viewingHistoryItem.timestamp).toLocaleDateString()} at {new Date(viewingHistoryItem.timestamp).toLocaleTimeString()}
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={handleBackFromHistory} className="border-indigo-500/30 text-indigo-300 hover:bg-indigo-500/10">
                <VscArrowLeft className="w-3.5 h-3.5 mr-1" />
                Back
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Results Dashboard */}
        {!loading && hasResults && (
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="bg-gray-900 border border-gray-800 p-1">
              <TabsTrigger value="overview" className="data-[state=active]:bg-indigo-600 data-[state=active]:text-white text-gray-400 gap-1.5">
                <VscDashboard className="w-3.5 h-3.5" />
                Overview
              </TabsTrigger>
              <TabsTrigger value="issues" className="data-[state=active]:bg-indigo-600 data-[state=active]:text-white text-gray-400 gap-1.5">
                <VscListFlat className="w-3.5 h-3.5" />
                Issues ({allIssues.length})
              </TabsTrigger>
              <TabsTrigger value="history" className="data-[state=active]:bg-indigo-600 data-[state=active]:text-white text-gray-400 gap-1.5">
                <VscHistory className="w-3.5 h-3.5" />
                History
              </TabsTrigger>
            </TabsList>

            {/* Overview Tab */}
            <TabsContent value="overview" className="space-y-6 mt-4">
              {/* Score + Issue Summary row */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Score Card */}
                <Card className="bg-gray-900 border-gray-800 lg:col-span-1">
                  <CardContent className="flex flex-col items-center justify-center py-8">
                    <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-4">Quality Score</p>
                    <ScoreRing score={displayResult?.overall_score ?? 0} />
                    <p className="text-xs text-gray-500 mt-4">out of 10</p>
                  </CardContent>
                </Card>

                {/* Issue Summary Cards */}
                <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {/* Total */}
                  <Card className="bg-gray-900 border-gray-800">
                    <CardContent className="py-5 flex flex-col items-center text-center">
                      <div className="p-2.5 rounded-lg bg-gray-800 mb-3">
                        <VscFeedback className="w-5 h-5 text-gray-400" />
                      </div>
                      <span className="text-2xl font-bold text-gray-100">{displayResult?.total_issues ?? 0}</span>
                      <span className="text-xs text-gray-500 mt-1">Total Issues</span>
                    </CardContent>
                  </Card>
                  {/* Critical */}
                  <Card className="bg-gray-900 border-gray-800 border-l-2 border-l-red-500/50">
                    <CardContent className="py-5 flex flex-col items-center text-center">
                      <div className="p-2.5 rounded-lg bg-red-500/10 mb-3">
                        <VscBug className="w-5 h-5 text-red-400" />
                      </div>
                      <span className="text-2xl font-bold text-red-400">{displayResult?.critical_issues ?? 0}</span>
                      <span className="text-xs text-gray-500 mt-1">Critical</span>
                    </CardContent>
                  </Card>
                  {/* Warnings */}
                  <Card className="bg-gray-900 border-gray-800 border-l-2 border-l-amber-500/50">
                    <CardContent className="py-5 flex flex-col items-center text-center">
                      <div className="p-2.5 rounded-lg bg-amber-500/10 mb-3">
                        <VscWarning className="w-5 h-5 text-amber-400" />
                      </div>
                      <span className="text-2xl font-bold text-amber-400">{displayResult?.warning_issues ?? 0}</span>
                      <span className="text-xs text-gray-500 mt-1">Warnings</span>
                    </CardContent>
                  </Card>
                  {/* Info */}
                  <Card className="bg-gray-900 border-gray-800 border-l-2 border-l-blue-500/50">
                    <CardContent className="py-5 flex flex-col items-center text-center">
                      <div className="p-2.5 rounded-lg bg-blue-500/10 mb-3">
                        <VscInfo className="w-5 h-5 text-blue-400" />
                      </div>
                      <span className="text-2xl font-bold text-blue-400">{displayResult?.info_issues ?? 0}</span>
                      <span className="text-xs text-gray-500 mt-1">Info</span>
                    </CardContent>
                  </Card>
                </div>
              </div>

              {/* Summary */}
              {displayResult?.summary && (
                <Card className="bg-gray-900 border-gray-800">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm flex items-center gap-2 text-gray-300">
                      <VscPulse className="w-4 h-4 text-indigo-400" />
                      Review Summary
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {renderMarkdown(displayResult.summary)}
                  </CardContent>
                </Card>
              )}

              {/* Strengths + Recommendations */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Strengths */}
                {strengths.length > 0 && (
                  <Card className="bg-gray-900 border-gray-800">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm flex items-center gap-2 text-gray-300">
                        <VscCheck className="w-4 h-4 text-emerald-400" />
                        Strengths
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ul className="space-y-2.5">
                        {strengths.map((s, i) => (
                          <li key={i} className="flex items-start gap-2.5">
                            <div className="mt-1 p-0.5 rounded bg-emerald-500/20">
                              <VscCheck className="w-3 h-3 text-emerald-400" />
                            </div>
                            <span className="text-sm text-gray-300">{typeof s === 'string' ? s : String(s)}</span>
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                )}

                {/* Recommendations */}
                {recommendations.length > 0 && (
                  <Card className="bg-gray-900 border-gray-800">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm flex items-center gap-2 text-gray-300">
                        <VscLightbulb className="w-4 h-4 text-amber-400" />
                        Recommendations
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ul className="space-y-2.5">
                        {recommendations.map((r, i) => (
                          <li key={i} className="flex items-start gap-2.5">
                            <div className="mt-1 p-0.5 rounded bg-amber-500/20">
                              <VscTarget className="w-3 h-3 text-amber-400" />
                            </div>
                            <span className="text-sm text-gray-300">{typeof r === 'string' ? r : String(r)}</span>
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                )}
              </div>
            </TabsContent>

            {/* Issues Tab */}
            <TabsContent value="issues" className="space-y-4 mt-4">
              {/* Filters */}
              <Card className="bg-gray-900 border-gray-800">
                <CardContent className="py-3">
                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="flex-1">
                      <Label className="text-xs text-gray-500 mb-1.5 block">Severity</Label>
                      <Select value={severityFilter} onValueChange={setSeverityFilter}>
                        <SelectTrigger className="bg-gray-950 border-gray-800 text-gray-200 h-9 text-sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-gray-900 border-gray-800">
                          <SelectItem value="all" className="text-gray-200 focus:bg-gray-800 focus:text-gray-100">All Severities</SelectItem>
                          <SelectItem value="critical" className="text-red-400 focus:bg-gray-800 focus:text-red-300">Critical</SelectItem>
                          <SelectItem value="warning" className="text-amber-400 focus:bg-gray-800 focus:text-amber-300">Warning</SelectItem>
                          <SelectItem value="info" className="text-blue-400 focus:bg-gray-800 focus:text-blue-300">Info</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex-1">
                      <Label className="text-xs text-gray-500 mb-1.5 block">Category</Label>
                      <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                        <SelectTrigger className="bg-gray-950 border-gray-800 text-gray-200 h-9 text-sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-gray-900 border-gray-800">
                          <SelectItem value="all" className="text-gray-200 focus:bg-gray-800 focus:text-gray-100">All Categories</SelectItem>
                          {allCategories.map((cat) => (
                            <SelectItem key={cat} value={cat} className="text-gray-200 focus:bg-gray-800 focus:text-gray-100 capitalize">{cat}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex items-end">
                      <Button variant="ghost" size="sm" onClick={() => { setSeverityFilter('all'); setCategoryFilter('all') }} className="text-gray-500 hover:text-gray-300 h-9">
                        <VscClose className="w-3.5 h-3.5 mr-1" />
                        Clear Filters
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Issue Count */}
              <div className="flex items-center justify-between">
                <p className="text-sm text-gray-500">
                  Showing {filteredIssues.length} of {allIssues.length} issues
                </p>
              </div>

              {/* Issues List */}
              {filteredIssues.length === 0 ? (
                <Card className="bg-gray-900 border-gray-800">
                  <CardContent className="py-12 flex flex-col items-center text-center">
                    <VscSearch className="w-10 h-10 text-gray-700 mb-3" />
                    <p className="text-sm text-gray-500">
                      {allIssues.length === 0
                        ? 'No issues found in the review'
                        : 'No issues match the current filters'}
                    </p>
                    {allIssues.length > 0 && (
                      <Button variant="ghost" size="sm" onClick={() => { setSeverityFilter('all'); setCategoryFilter('all') }} className="text-indigo-400 hover:text-indigo-300 mt-2">
                        Clear filters
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ) : (
                <ScrollArea className="h-auto max-h-[70vh]">
                  <div className="space-y-3 pr-2">
                    {filteredIssues.map((issue, i) => (
                      <IssueCard key={i} issue={issue} index={i} />
                    ))}
                  </div>
                </ScrollArea>
              )}
            </TabsContent>

            {/* History Tab */}
            <TabsContent value="history" className="space-y-4 mt-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-gray-500">
                  {history.length === 0 ? 'No past reviews yet' : `${history.length} past review${history.length === 1 ? '' : 's'}`}
                </p>
                {history.length > 0 && (
                  <Button variant="ghost" size="sm" onClick={handleClearHistory} className="text-red-400 hover:text-red-300 hover:bg-red-500/10">
                    <VscTrash className="w-3.5 h-3.5 mr-1" />
                    Clear History
                  </Button>
                )}
              </div>

              {history.length === 0 ? (
                <Card className="bg-gray-900 border-gray-800">
                  <CardContent className="py-12 flex flex-col items-center text-center">
                    <VscHistory className="w-10 h-10 text-gray-700 mb-3" />
                    <p className="text-sm text-gray-400 font-medium">No review history</p>
                    <p className="text-xs text-gray-600 mt-1">Completed reviews will appear here</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-3">
                  {history.map((item) => {
                    const sc = getScoreColor(item.score)
                    const inputPreview = (item.input ?? '').slice(0, 60) + ((item.input ?? '').length > 60 ? '...' : '')
                    return (
                      <Card
                        key={item.id}
                        className={cn('bg-gray-900 border-gray-800 cursor-pointer transition-all duration-200 hover:border-indigo-500/40 hover:bg-gray-900/80', viewingHistoryItem?.id === item.id && 'border-indigo-500/60 bg-gray-900/90')}
                        onClick={() => handleViewHistoryItem(item)}
                      >
                        <CardContent className="py-4 flex items-center gap-4">
                          <div className={cn('w-12 h-12 rounded-full flex items-center justify-center ring-2 font-bold text-sm', sc.bg, sc.text, sc.ring)}>
                            {item.score.toFixed(1)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1 flex-wrap">
                              <span className="text-xs text-gray-500">{new Date(item.timestamp).toLocaleDateString()}</span>
                              <span className="text-xs text-gray-700">|</span>
                              <span className="text-xs text-gray-500">{new Date(item.timestamp).toLocaleTimeString()}</span>
                            </div>
                            <p className="text-sm text-gray-300 font-mono truncate">{inputPreview}</p>
                            <div className="flex items-center gap-3 mt-1.5">
                              <span className="text-xs text-gray-500">{item.totalIssues} issue{item.totalIssues === 1 ? '' : 's'}</span>
                              {item.criticalIssues > 0 && (
                                <Badge className="text-[10px] bg-red-500/10 text-red-400 border-red-500/30 border">{item.criticalIssues} critical</Badge>
                              )}
                            </div>
                          </div>
                          <VscEye className="w-4 h-4 text-gray-600" />
                        </CardContent>
                      </Card>
                    )
                  })}
                </div>
              )}
            </TabsContent>
          </Tabs>
        )}

        {/* Empty State (no results, no loading, no error, no sample data) */}
        {!loading && !hasResults && !error && (
          <Card className="bg-gray-900 border-gray-800">
            <CardContent className="py-16 flex flex-col items-center text-center">
              <div className="p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 mb-5">
                <VscCode className="w-10 h-10 text-indigo-400" />
              </div>
              <h2 className="text-lg font-semibold text-gray-200 mb-2">Ready to review your code</h2>
              <p className="text-sm text-gray-500 max-w-md">
                Paste a GitHub pull request URL or a code snippet above and click
                &quot;Review Code&quot; to get a detailed analysis of code quality, potential
                bugs, security issues, and improvement suggestions.
              </p>
              <div className="flex items-center gap-6 mt-6">
                <div className="flex items-center gap-2 text-xs text-gray-600">
                  <VscBug className="w-3.5 h-3.5 text-red-500/60" />
                  Bug Detection
                </div>
                <div className="flex items-center gap-2 text-xs text-gray-600">
                  <VscShield className="w-3.5 h-3.5 text-purple-500/60" />
                  Security Audit
                </div>
                <div className="flex items-center gap-2 text-xs text-gray-600">
                  <VscSymbolColor className="w-3.5 h-3.5 text-cyan-500/60" />
                  Style Check
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Agent Info */}
        <Card className="bg-gray-900/50 border-gray-800/60">
          <CardContent className="py-3 px-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className={cn('w-2 h-2 rounded-full', activeAgentId ? 'bg-indigo-400 animate-pulse' : 'bg-gray-600')}>
                </div>
                <span className="text-xs text-gray-500">Code Review Agent</span>
                <span className="text-[10px] font-mono text-gray-700">{AGENT_ID.slice(0, 8)}...</span>
              </div>
              <span className="text-[10px] text-gray-700">
                {activeAgentId ? 'Processing...' : 'Ready'}
              </span>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
