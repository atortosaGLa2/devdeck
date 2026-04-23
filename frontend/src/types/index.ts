export type RepoSource = 'github' | 'gitea'

export interface Repo {
  id: string
  source: RepoSource
  owner: string
  name: string
  full_name: string
  description: string | null
  url: string
  clone_url: string
  private: boolean
  archived: boolean
  fork: boolean
  stars: number
  forks: number
  open_issues: number
  language: string | null
  languages: Record<string, number>
  topics: string[]
  license: string | null
  size_kb: number
  default_branch: string
  created_at: string
  updated_at: string
  pushed_at: string
  has_actions: boolean
}

export interface Commit {
  sha: string
  short_sha: string
  message: string
  author: { name: string; email: string; avatar: string }
  committed_at: string
  diff_url: string
}

export interface PullRequest {
  number: number
  title: string
  state: 'open' | 'closed' | 'merged'
  author: string
  created_at: string
  labels: string[]
  reviewers: string[]
}

export interface Issue {
  number: number
  title: string
  state: 'open' | 'closed'
  labels: string[]
  author: string
  created_at: string
}

export interface Branch {
  name: string
  sha: string
  ahead: number
  behind: number
  protected: boolean
}

export interface FileNode {
  name: string
  path: string
  type: 'file' | 'dir'
  size: number
  children?: FileNode[]
}

export interface Container {
  id: string
  repo_id: string
  name: string
  status: 'running' | 'stopped' | 'error' | 'starting'
  command: string
  ports: Record<string, number>
  created_at: string
}

export interface StackProposal {
  detected: ('dockerfile' | 'compose' | 'npm' | 'pip' | 'pyproject')[]
  command: string
  ports: number[]
  env_vars: string[]
}

export interface KpiSummary {
  total_repos: number
  commits_30d: number
  open_prs: number
  open_issues: number
  streak_days: number
  languages: Record<string, number>
}

export interface AppConfig {
  github_token: string
  gitea_url: string
  gitea_token: string
  cache_ttl: number
  clone_base_path: string
}

export interface RepoFilters {
  source?: RepoSource | 'all'
  language?: string
  owner?: string
  visibility?: 'public' | 'private' | 'all'
  search?: string
  sort?: 'updated' | 'stars' | 'name'
}
