'use client'

import useSWR from 'swr'
import { Database, GitCommit, GitPullRequest, Bug, Flame } from 'lucide-react'
import { api } from '@/lib/api'
import type { KpiSummary } from '@/types'
import { cn } from '@/lib/utils'

const fetcher = (url: string) => api.get<KpiSummary>(url)

interface KpiCardProps {
  icon: React.ReactNode
  label: string
  value: string | number | undefined
  loading: boolean
}

function KpiCard({ icon, label, value, loading }: KpiCardProps) {
  return (
    <div className="glass rounded-lg p-3 flex items-center gap-3 flex-1 min-w-0 hover:border-matrix-border-2 transition-all duration-150">
      <div className="shrink-0 text-matrix-green">{icon}</div>
      <div className="min-w-0">
        <div className="text-xs text-matrix-muted font-ui truncate">{label}</div>
        {loading ? (
          <div className="h-6 w-12 shimmer rounded mt-0.5" />
        ) : (
          <div className="text-xl font-mono text-matrix-green leading-tight">
            {value ?? '—'}
          </div>
        )}
      </div>
    </div>
  )
}

export function KpiBar() {
  const { data, isLoading } = useSWR<KpiSummary>('/api/kpis', fetcher, {
    refreshInterval: 60_000,
    revalidateOnFocus: false,
  })

  const kpis = [
    {
      icon: <Database className="w-4 h-4" strokeWidth={1.5} />,
      label: 'Total Repos',
      value: data?.total_repos,
    },
    {
      icon: <GitCommit className="w-4 h-4" strokeWidth={1.5} />,
      label: 'Commits 30d',
      value: data?.commits_30d,
    },
    {
      icon: <GitPullRequest className="w-4 h-4" strokeWidth={1.5} />,
      label: 'PRs Abiertos',
      value: data?.open_prs,
    },
    {
      icon: <Bug className="w-4 h-4" strokeWidth={1.5} />,
      label: 'Issues',
      value: data?.open_issues,
    },
    {
      icon: <Flame className="w-4 h-4" strokeWidth={1.5} />,
      label: 'Streak',
      value: data?.streak_days !== undefined ? `${data.streak_days}d` : undefined,
    },
  ]

  return (
    <div className={cn('flex gap-3', 'flex-wrap sm:flex-nowrap')}>
      {kpis.map((kpi) => (
        <KpiCard key={kpi.label} {...kpi} loading={isLoading} />
      ))}
    </div>
  )
}
