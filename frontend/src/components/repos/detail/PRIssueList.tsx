import { formatDistanceToNow } from 'date-fns'
import { es } from 'date-fns/locale'
import { GitPullRequest, CircleDot, GitMerge } from 'lucide-react'
import type { PullRequest, Issue } from '@/types'
import { cn } from '@/lib/utils'

type Item = (PullRequest & { _type: 'pr' }) | (Issue & { _type: 'issue' })

// Badge de estado de PR/Issue
function StateBadge({ state }: { state: 'open' | 'closed' | 'merged' }) {
  const styles = {
    open: 'bg-green-950/50 text-green-400 border-green-900/40',
    closed: 'bg-red-950/50 text-red-400 border-red-900/40',
    merged: 'bg-purple-950/50 text-purple-400 border-purple-900/40',
  }

  const icons = {
    open: <CircleDot className="w-2.5 h-2.5" strokeWidth={1.5} />,
    closed: <CircleDot className="w-2.5 h-2.5" strokeWidth={1.5} />,
    merged: <GitMerge className="w-2.5 h-2.5" strokeWidth={1.5} />,
  }

  const labels = { open: 'Open', closed: 'Closed', merged: 'Merged' }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-ui border',
        styles[state],
      )}
    >
      {icons[state]}
      {labels[state]}
    </span>
  )
}

interface LabelBadgeProps {
  label: string
}

function LabelBadge({ label }: LabelBadgeProps) {
  return (
    <span className="px-1.5 py-0.5 rounded text-[10px] font-ui bg-matrix-surface-2 text-matrix-muted border border-matrix-border">
      {label}
    </span>
  )
}

// Skeleton de un item
function ItemSkeleton() {
  return (
    <div className="flex items-start gap-3 py-3 border-b border-matrix-border">
      <div className="h-4 w-12 shimmer rounded" />
      <div className="flex-1 space-y-1.5">
        <div className="h-3.5 w-2/3 shimmer rounded" />
        <div className="h-3 w-1/3 shimmer rounded" />
      </div>
    </div>
  )
}

// Lista de PRs
interface PRListProps {
  prs: PullRequest[]
  loading?: boolean
}

export function PRList({ prs, loading = false }: PRListProps) {
  if (loading) {
    return (
      <div>
        {Array.from({ length: 5 }).map((_, i) => <ItemSkeleton key={i} />)}
      </div>
    )
  }

  if (prs.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-10 text-matrix-muted">
        <GitPullRequest className="w-8 h-8 opacity-30" strokeWidth={1} />
        <p className="text-sm font-ui">Sin pull requests.</p>
      </div>
    )
  }

  return (
    <div className="divide-y divide-matrix-border">
      {prs.map((pr) => {
        const raw = pr as any
        const author = pr.author ?? raw.user?.login ?? '—'
        const labels: string[] = pr.labels ?? []
        const timeAgo = formatDistanceToNow(new Date(pr.created_at), {
          addSuffix: true,
          locale: es,
        })
        return (
          <div
            key={pr.number}
            className="flex items-start gap-3 py-3 hover:bg-matrix-surface-2/40 transition-colors duration-100 px-1 -mx-1 rounded"
          >
            <span className="font-mono text-xs text-matrix-green mt-0.5 shrink-0">
              #{pr.number}
            </span>
            <div className="flex-1 min-w-0 space-y-1">
              <p className="text-sm text-matrix-text font-ui truncate">{pr.title}</p>
              <div className="flex flex-wrap items-center gap-1.5">
                <StateBadge state={pr.state} />
                {labels.map((l) => (
                  <LabelBadge key={l} label={l} />
                ))}
                <span className="text-xs text-matrix-muted font-ui">
                  por {author} · {timeAgo}
                </span>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

// Lista de Issues
interface IssueListProps {
  issues: Issue[]
  loading?: boolean
}

export function IssueList({ issues, loading = false }: IssueListProps) {
  if (loading) {
    return (
      <div>
        {Array.from({ length: 5 }).map((_, i) => <ItemSkeleton key={i} />)}
      </div>
    )
  }

  if (issues.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-10 text-matrix-muted">
        <CircleDot className="w-8 h-8 opacity-30" strokeWidth={1} />
        <p className="text-sm font-ui">Sin issues.</p>
      </div>
    )
  }

  return (
    <div className="divide-y divide-matrix-border">
      {issues.map((issue) => {
        const raw = issue as any
        const author = issue.author ?? raw.user?.login ?? '—'
        const labels: string[] = issue.labels ?? []
        const timeAgo = formatDistanceToNow(new Date(issue.created_at), {
          addSuffix: true,
          locale: es,
        })
        return (
          <div
            key={issue.number}
            className="flex items-start gap-3 py-3 hover:bg-matrix-surface-2/40 transition-colors duration-100 px-1 -mx-1 rounded"
          >
            <span className="font-mono text-xs text-matrix-green mt-0.5 shrink-0">
              #{issue.number}
            </span>
            <div className="flex-1 min-w-0 space-y-1">
              <p className="text-sm text-matrix-text font-ui truncate">{issue.title}</p>
              <div className="flex flex-wrap items-center gap-1.5">
                <StateBadge state={issue.state} />
                {labels.map((l) => (
                  <LabelBadge key={l} label={l} />
                ))}
                <span className="text-xs text-matrix-muted font-ui">
                  por {author} · {timeAgo}
                </span>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
