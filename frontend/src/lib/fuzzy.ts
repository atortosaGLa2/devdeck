import Fuse, { type IFuseOptions } from 'fuse.js'
import type { Repo } from '@/types'

const FUSE_OPTIONS: IFuseOptions<Repo> = {
  keys: ['full_name', 'description', 'topics', 'language'],
  threshold: 0.3,
  includeScore: true,
}

export function fuzzySearchRepos(repos: Repo[], query: string): Repo[] {
  if (!query.trim()) return repos
  const fuse = new Fuse(repos, FUSE_OPTIONS)
  return fuse.search(query).map((r) => r.item)
}
