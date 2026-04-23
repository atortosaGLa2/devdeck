'use client'

import { useMemo } from 'react'
import { Inbox } from 'lucide-react'
import { fuzzySearchRepos } from '@/lib/fuzzy'
import { RepoCard } from '@/components/repos/RepoCard'
import type { Repo, RepoFilters } from '@/types'
import { cn } from '@/lib/utils'

interface RepoGridProps {
  repos: Repo[]
  filters: RepoFilters
  loading: boolean
}

// Skeleton de una card
function CardSkeleton() {
  return (
    <div className="glass rounded-xl p-4 flex flex-col gap-3">
      <div className="flex justify-between gap-2">
        <div className="h-4 w-32 shimmer rounded" />
        <div className="h-4 w-10 shimmer rounded" />
      </div>
      <div className="h-3 w-full shimmer rounded" />
      <div className="h-3 w-3/4 shimmer rounded" />
      <div className="flex gap-3 mt-auto">
        <div className="h-3 w-12 shimmer rounded" />
        <div className="ml-auto flex gap-2">
          <div className="h-3 w-8 shimmer rounded" />
          <div className="h-3 w-8 shimmer rounded" />
        </div>
      </div>
    </div>
  )
}

// Filtrado local de repos (complementa el filtrado del backend)
function filterRepos(repos: Repo[], filters: RepoFilters): Repo[] {
  let result = repos

  // Filtro de source (ya viene del backend, pero por seguridad)
  if (filters.source && filters.source !== 'all') {
    result = result.filter((r) => r.source === filters.source)
  }

  // Filtro de lenguaje
  if (filters.language) {
    result = result.filter((r) => r.language === filters.language)
  }

  // Filtro de visibilidad
  if (filters.visibility && filters.visibility !== 'all') {
    const isPrivate = filters.visibility === 'private'
    result = result.filter((r) => r.private === isPrivate)
  }

  // Búsqueda fuzzy local (si hay query)
  if (filters.search?.trim()) {
    result = fuzzySearchRepos(result, filters.search)
  }

  // Ordenar
  if (filters.sort === 'stars') {
    result = [...result].sort((a, b) => b.stars - a.stars)
  } else if (filters.sort === 'name') {
    result = [...result].sort((a, b) => a.name.localeCompare(b.name))
  } else {
    // Por defecto: updated
    result = [...result].sort(
      (a, b) => new Date(b.pushed_at).getTime() - new Date(a.pushed_at).getTime(),
    )
  }

  return result
}

export function RepoGrid({ repos, filters, loading }: RepoGridProps) {
  const filtered = useMemo(() => filterRepos(repos, filters), [repos, filters])

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {Array.from({ length: 9 }).map((_, i) => (
          <CardSkeleton key={i} />
        ))}
      </div>
    )
  }

  if (filtered.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4 text-matrix-muted">
        <Inbox className="w-12 h-12 opacity-30" strokeWidth={1} />
        <p className="text-sm font-ui">
          {repos.length === 0
            ? 'No hay repositorios. Configura tus tokens en Settings.'
            : 'Sin resultados para los filtros aplicados.'}
        </p>
      </div>
    )
  }

  return (
    <div
      className={cn(
        'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4',
      )}
    >
      {filtered.map((repo) => (
        <RepoCard key={`${repo.source}:${repo.full_name}`} repo={repo} />
      ))}
    </div>
  )
}
