// módulo devdeck — implementación pendiente
import useSWR from 'swr'
import { api } from '@/lib/api'
import type { Container } from '@/types'

export function useContainers() {
  const { data, error, isLoading, mutate } = useSWR<Container[]>(
    '/api/containers',
    () => api.get<Container[]>('/api/containers'),
  )
  return { containers: data ?? [], error, isLoading, mutate }
}

export function useContainer(cid: string) {
  const { data, error, isLoading } = useSWR<Container>(
    `/api/containers/${cid}`,
    () => api.get<Container>(`/api/containers/${cid}`),
  )
  return { container: data, error, isLoading }
}
