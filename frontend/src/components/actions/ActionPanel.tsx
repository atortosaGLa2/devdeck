'use client'

import { useState, useCallback } from 'react'
import useSWR from 'swr'
import { Copy, Code2, Loader2, Terminal } from 'lucide-react'
import { api } from '@/lib/api'
import { useContainers } from '@/hooks/useContainer'
import { DockerActions, ContainerStatus } from './DockerActions'
import { CloneProgress } from './CloneProgress'
import type { StackProposal, Container } from '@/types'
import { cn } from '@/lib/utils'

interface ActionPanelProps {
  source: string
  id: string
}

export function ActionPanel({ source, id }: ActionPanelProps) {
  const [cloning, setCloning] = useState(false)
  const [containerStatus, setContainerStatus] = useState<Container['status']>('stopped')
  const [copied, setCopied] = useState(false)

  // Decodifica siempre el id para las URLs de la API
  const repoId = decodeURIComponent(id)
  const base = `/api/repos/${source}/${repoId}`

  // Detecta el stack del repo
  const { data: stack, isLoading: stackLoading } = useSWR<StackProposal>(
    `${base}/detect-stack`,
    (url: string) => api.post<StackProposal>(url),
  )

  // Busca si ya hay un contenedor para este repo
  const { containers } = useContainers()
  const container = containers.find((c) => c.repo_id === `${source}:${repoId}`)

  // Actualiza el estado del contenedor cuando cambia desde DockerActions
  const handleStatusChange = useCallback((s: Container['status']) => {
    setContainerStatus(s)
  }, [])

  const copyCommand = () => {
    if (stack?.command) {
      navigator.clipboard.writeText(stack.command)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const openVSCode = () => {
    window.open(`vscode://vscode.git/clone?url=${encodeURIComponent(`git@github.com:${decodeURIComponent(id)}.git`)}`)
  }

  return (
    <div className="space-y-4">
      {/* Título */}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-ui text-matrix-muted uppercase tracking-widest">
          Actions
        </h2>
        {container && (
          <ContainerStatus status={container.status ?? containerStatus} />
        )}
      </div>

      {/* Stack detectado */}
      <div className="glass rounded-lg p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Terminal className="w-3.5 h-3.5 text-matrix-muted" strokeWidth={1.5} />
          <span className="text-xs text-matrix-muted font-ui uppercase tracking-widest">
            Stack detectado
          </span>
        </div>

        {stackLoading ? (
          <div className="flex items-center gap-2 text-xs text-matrix-muted font-ui">
            <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.5} />
            Analizando repositorio…
          </div>
        ) : stack ? (
          <div className="space-y-2">
            {/* Tecnologías detectadas */}
            <div className="flex flex-wrap gap-1.5">
              {stack.detected.map((d) => (
                <span
                  key={d}
                  className="px-2 py-0.5 rounded text-[11px] font-ui bg-matrix-surface-2 text-matrix-muted border border-matrix-border capitalize"
                >
                  {d}
                </span>
              ))}
            </div>

            {/* Comando propuesto */}
            <div className="relative">
              <div className="flex items-center justify-between bg-matrix-bg rounded border border-matrix-border px-3 py-2">
                <code className="text-xs font-mono text-matrix-green">{stack.command}</code>
                <button
                  onClick={copyCommand}
                  className="shrink-0 ml-2 text-matrix-muted hover:text-matrix-text transition-colors duration-150"
                  title="Copiar comando"
                >
                  <Copy className={cn('w-3.5 h-3.5', copied && 'text-matrix-green')} strokeWidth={1.5} />
                </button>
              </div>
            </div>

            {/* Puertos y env vars */}
            {stack.ports.length > 0 && (
              <div className="text-xs text-matrix-muted font-ui">
                Puertos: <span className="font-mono text-matrix-text">{stack.ports.join(', ')}</span>
              </div>
            )}
            {stack.env_vars.length > 0 && (
              <div className="text-xs text-matrix-muted font-ui">
                Variables: <span className="font-mono text-matrix-text">{stack.env_vars.join(', ')}</span>
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-matrix-muted font-ui">
            No se pudo detectar el stack automáticamente.
          </p>
        )}
      </div>

      {/* Acciones rápidas */}
      <div className="glass rounded-lg p-4 space-y-3">
        <span className="text-xs text-matrix-muted font-ui uppercase tracking-widest">
          Acciones rápidas
        </span>

        <div className="flex flex-wrap gap-2">
          {/* Docker actions si hay contenedor */}
          {container ? (
            <DockerActions
              containerId={container.id}
              status={container.status}
              onStatusChange={handleStatusChange}
            />
          ) : null}

          {/* Clone */}
          <button
            onClick={() => setCloning((v) => !v)}
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 rounded border text-xs font-ui transition-all duration-150',
              cloning
                ? 'border-matrix-green text-matrix-green bg-matrix-green/10'
                : 'border-matrix-border text-matrix-muted hover:border-matrix-border-2 hover:text-matrix-text',
            )}
          >
            <Loader2 className={cn('w-3 h-3', cloning && 'animate-spin')} strokeWidth={1.5} />
            {cloning ? 'Clonando…' : 'Clone'}
          </button>

          {/* Abrir en VS Code */}
          <button
            onClick={openVSCode}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-matrix-border text-xs font-ui text-matrix-muted hover:border-matrix-border-2 hover:text-matrix-text transition-all duration-150"
          >
            <Code2 className="w-3 h-3" strokeWidth={1.5} />
            VS Code
          </button>
        </div>
      </div>

      {/* Progress del clone */}
      {cloning && (
        <div className="glass rounded-lg p-4">
          <CloneProgress
            source={source}
            id={id}
            onComplete={() => setCloning(false)}
          />
        </div>
      )}
    </div>
  )
}
