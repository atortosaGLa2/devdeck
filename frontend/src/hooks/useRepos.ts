import useSWR from 'swr'
import { api } from '@/lib/api'
import type { Repo, RepoFilters } from '@/types'

function buildQuery(filters: RepoFilters): string {
  const params = new URLSearchParams()
  if (filters.source && filters.source !== 'all') params.set('source', filters.source)
  if (filters.language) params.set('language', filters.language)
  if (filters.owner) params.set('owner', filters.owner)
  if (filters.visibility && filters.visibility !== 'all') params.set('visibility', filters.visibility)
  if (filters.search) params.set('search', filters.search)
  if (filters.sort) params.set('sort', filters.sort)
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}

export function useRepos(filters: RepoFilters = {}) {
  const key = `/api/repos${buildQuery(filters)}`
  const { data, error, isLoading, mutate } = useSWR<Repo[]>(key, () =>
    api.get<Repo[]>(key),
  )
  return { repos: data ?? [], error, isLoading, mutate }
}

export function useRepo(source: string, id: string) {
  const repoId = decodeURIComponent(id)
  const key = `/api/repos/${source}/${repoId}`
  const { data, error, isLoading } = useSWR<Repo>(key, () => api.get<Repo>(key))
  return { repo: data, error, isLoading }
}
