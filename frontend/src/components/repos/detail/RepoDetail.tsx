'use client'

import { useState } from 'react'
import useSWR from 'swr'
import * as Tabs from '@radix-ui/react-tabs'
import {
  Star,
  GitBranch,
  Scale,
  CircleDot,
  Github,
  ExternalLink,
  Eye,
} from 'lucide-react'
import { api } from '@/lib/api'
import { useRepo } from '@/hooks/useRepos'
import { LanguageBar } from './LanguageBar'
import { ContribGraph } from './ContribGraph'
import { CommitList } from './CommitList'
import { PRList, IssueList } from './PRIssueList'
import { FileTree } from './FileTree'
import { MonacoViewer } from './MonacoViewer'
import { ActionPanel } from '@/components/actions/ActionPanel'
import type { Commit, PullRequest, Issue, FileNode } from '@/types'
import { cn } from '@/lib/utils'

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'commits', label: 'Commits' },
  { id: 'prs', label: 'PRs' },
  { id: 'issues', label: 'Issues' },
  { id: 'files', label: 'Files' },
  { id: 'actions', label: 'Actions' },
]

interface RepoDetailProps {
  source: string
  id: string
}

export function RepoDetail({ source, id }: RepoDetailProps) {
  const [activeTab, setActiveTab] = useState('overview')
  const [selectedFile, setSelectedFile] = useState<FileNode | null>(null)
  const [fileContent, setFileContent] = useState<string>('')

  // Decodifica el id (puede venir como "owner%2Frepo" desde la URL)
  const repoId = decodeURIComponent(id)
  const base = `/api/repos/${source}/${repoId}`

  // Datos del repo
  const { repo, isLoading: repoLoading } = useRepo(source, id)

  // Datos de commits (carga solo al entrar al tab)
  const { data: commits, isLoading: commitsLoading } = useSWR<Commit[]>(
    activeTab === 'commits' ? `${base}/commits` : null,
    (url: string) => api.get<Commit[]>(url),
  )

  // PRs
  const { data: prs, isLoading: prsLoading } = useSWR<PullRequest[]>(
    activeTab === 'prs' ? `${base}/prs` : null,
    (url: string) => api.get<PullRequest[]>(url),
  )

  // Issues
  const { data: issues, isLoading: issuesLoading } = useSWR<Issue[]>(
    activeTab === 'issues' ? `${base}/issues` : null,
    (url: string) => api.get<Issue[]>(url),
  )

  // Árbol de ficheros
  const { data: fileTree, isLoading: treeLoading } = useSWR<FileNode[]>(
    activeTab === 'files' ? `${base}/files` : null,
    (url: string) => api.get<FileNode[]>(url),
  )

  // Carga contenido de un archivo al hacer click
  const handleFileClick = async (node: FileNode) => {
    setSelectedFile(node)
    try {
      const content = await api.get<{ content: string }>(
        `${base}/files/content?path=${encodeURIComponent(node.path)}`,
      )
      setFileContent(content.content)
    } catch {
      setFileContent('// Error cargando el archivo')
    }
  }

  if (repoLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-64 shimmer rounded" />
        <div className="h-4 w-96 shimmer rounded" />
        <div className="h-4 w-32 shimmer rounded" />
      </div>
    )
  }

  if (!repo) {
    return (
      <div className="text-matrix-muted text-sm font-ui">
        Repositorio no encontrado: {source}/{decodeURIComponent(id)}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Cabecera del repo */}
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl font-mono font-bold text-matrix-text">
              {repo.full_name}
            </h1>

            {/* Badge source */}
            {repo.source === 'github' ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-ui bg-blue-950/40 text-blue-400 border border-blue-900/30">
                <Github className="w-3 h-3" strokeWidth={1.5} />
                GitHub
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-ui bg-orange-950/40 text-orange-400 border border-orange-900/30">
                Gitea
              </span>
            )}

            {/* Badge privado */}
            {repo.private && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-ui bg-matrix-surface-2 text-matrix-muted border border-matrix-border">
                <Eye className="w-3 h-3" strokeWidth={1.5} />
                Private
              </span>
            )}
          </div>

          {repo.description && (
            <p className="text-sm text-matrix-muted font-ui max-w-xl">{repo.description}</p>
          )}

          {/* Stats rápidos */}
          <div className="flex items-center gap-4 text-xs font-mono text-matrix-muted">
            <span className="flex items-center gap-1">
              <Star className="w-3 h-3" strokeWidth={1.5} />
              {repo.stars}
            </span>
            <span className="flex items-center gap-1">
              <GitBranch className="w-3 h-3" strokeWidth={1.5} />
              {repo.default_branch}
            </span>
            {repo.license && (
              <span className="flex items-center gap-1">
                <Scale className="w-3 h-3" strokeWidth={1.5} />
                {repo.license}
              </span>
            )}
            <span className="flex items-center gap-1">
              <CircleDot className="w-3 h-3" strokeWidth={1.5} />
              {repo.open_issues} issues
            </span>
          </div>

          {/* Topics */}
          {repo.topics.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {repo.topics.map((t) => (
                <span
                  key={t}
                  className="px-2 py-0.5 rounded text-[11px] font-ui bg-matrix-green/10 text-matrix-green border border-matrix-green/20"
                >
                  {t}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Enlace externo */}
        <a
          href={repo.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-matrix-border text-xs font-ui text-matrix-muted hover:text-matrix-text hover:border-matrix-border-2 transition-all duration-150 shrink-0"
        >
          <ExternalLink className="w-3 h-3" strokeWidth={1.5} />
          Abrir
        </a>
      </div>

      {/* Tabs */}
      <Tabs.Root value={activeTab} onValueChange={setActiveTab}>
        <Tabs.List className="flex gap-0 border-b border-matrix-border overflow-x-auto">
          {TABS.map((tab) => (
            <Tabs.Trigger
              key={tab.id}
              value={tab.id}
              className={cn(
                'px-4 py-2.5 text-sm font-ui border-b-2 -mb-px transition-all duration-150 whitespace-nowrap',
                activeTab === tab.id
                  ? 'border-matrix-green text-matrix-green'
                  : 'border-transparent text-matrix-muted hover:text-matrix-text',
              )}
            >
              {tab.label}
            </Tabs.Trigger>
          ))}
        </Tabs.List>

        {/* Overview */}
        <Tabs.Content value="overview" className="pt-5 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Descripción + topics */}
            <div className="lg:col-span-2 space-y-4">
              {repo.languages && Object.keys(repo.languages).length > 0 && (
                <div className="glass rounded-lg p-4 space-y-2">
                  <h3 className="text-xs text-matrix-muted font-ui uppercase tracking-widest">
                    Lenguajes
                  </h3>
                  <LanguageBar languages={repo.languages} />
                </div>
              )}
              <div className="glass rounded-lg p-4">
                <h3 className="text-xs text-matrix-muted font-ui uppercase tracking-widest mb-3">
                  Actividad
                </h3>
                <ContribGraph />
              </div>
            </div>

            {/* Stats sidebar */}
            <div className="space-y-3">
              <div className="glass rounded-lg p-4 space-y-3">
                <h3 className="text-xs text-matrix-muted font-ui uppercase tracking-widest">
                  Detalles
                </h3>
                <div className="space-y-2 text-sm font-ui">
                  <div className="flex justify-between">
                    <span className="text-matrix-muted">Stars</span>
                    <span className="font-mono text-matrix-green">{repo.stars}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-matrix-muted">Forks</span>
                    <span className="font-mono text-matrix-text">{repo.forks}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-matrix-muted">Issues</span>
                    <span className="font-mono text-matrix-text">{repo.open_issues}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-matrix-muted">Tamaño</span>
                    <span className="font-mono text-matrix-text">
                      {repo.size_kb > 1024
                        ? `${(repo.size_kb / 1024).toFixed(1)} MB`
                        : `${repo.size_kb} KB`}
                    </span>
                  </div>
                  {repo.license && (
                    <div className="flex justify-between">
                      <span className="text-matrix-muted">Licencia</span>
                      <span className="font-mono text-matrix-text">{repo.license}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </Tabs.Content>

        {/* Commits */}
        <Tabs.Content value="commits" className="pt-5">
          <div className="glass rounded-lg p-4">
            <CommitList commits={commits ?? []} loading={commitsLoading} />
          </div>
        </Tabs.Content>

        {/* PRs */}
        <Tabs.Content value="prs" className="pt-5">
          <div className="glass rounded-lg p-4">
            <PRList prs={prs ?? []} loading={prsLoading} />
          </div>
        </Tabs.Content>

        {/* Issues */}
        <Tabs.Content value="issues" className="pt-5">
          <div className="glass rounded-lg p-4">
            <IssueList issues={issues ?? []} loading={issuesLoading} />
          </div>
        </Tabs.Content>

        {/* Files */}
        <Tabs.Content value="files" className="pt-5">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Árbol de ficheros */}
            <div className="glass rounded-lg overflow-hidden">
              <div className="px-3 py-2 border-b border-matrix-border">
                <span className="text-xs text-matrix-muted font-ui uppercase tracking-widest">
                  Árbol de ficheros
                </span>
              </div>
              <div className="max-h-[600px] overflow-y-auto">
                <FileTree
                  nodes={fileTree ?? []}
                  onFileClick={handleFileClick}
                  selectedPath={selectedFile?.path}
                  loading={treeLoading}
                />
              </div>
            </div>

            {/* Viewer de código */}
            <div className="lg:col-span-2">
              {selectedFile ? (
                <MonacoViewer
                  content={fileContent}
                  path={selectedFile.path}
                />
              ) : (
                <div className="glass rounded-lg h-[400px] flex items-center justify-center">
                  <p className="text-sm text-matrix-muted font-ui">
                    Selecciona un archivo para ver su contenido
                  </p>
                </div>
              )}
            </div>
          </div>
        </Tabs.Content>

        {/* Actions */}
        <Tabs.Content value="actions" className="pt-5">
          <ActionPanel source={source} id={id} />
        </Tabs.Content>
      </Tabs.Root>
    </div>
  )
}
