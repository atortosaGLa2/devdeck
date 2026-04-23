'use client'

import { useState } from 'react'
import { Play, Square, RotateCcw, Loader2 } from 'lucide-react'
import { api } from '@/lib/api'
import type { Container } from '@/types'
import { cn } from '@/lib/utils'

// Indicador visual del estado del contenedor
export function ContainerStatus({ status }: { status: Container['status'] }) {
  const styles = {
    running: 'bg-matrix-green',
    stopped: 'bg-matrix-muted-2',
    error: 'bg-matrix-error',
    starting: 'bg-matrix-warning',
  }

  const labels = {
    running: 'running',
    stopped: 'stopped',
    error: 'error',
    starting: 'starting…',
  }

  return (
    <div className="flex items-center gap-1.5">
      <span
        className={cn(
          'w-2 h-2 rounded-full',
          styles[status],
          status === 'running' && 'animate-pulse',
          status === 'starting' && 'animate-pulse',
        )}
      />
      <span className={cn('text-xs font-mono', status === 'running' ? 'text-matrix-green' : 'text-matrix-muted')}>
        {labels[status]}
      </span>
    </div>
  )
}

interface DockerActionsProps {
  containerId: string
  status: Container['status']
  onStatusChange?: (status: Container['status']) => void
}

type ActionKey = 'start' | 'stop' | 'restart'

export function DockerActions({ containerId, status, onStatusChange }: DockerActionsProps) {
  const [loading, setLoading] = useState<ActionKey | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleAction = async (action: ActionKey) => {
    setLoading(action)
    setError(null)
    try {
      await api.post(`/api/containers/${containerId}/${action}`)
      // Optimista: actualiza estado según la acción
      const nextStatus: Container['status'] =
        action === 'stop' ? 'stopped' : 'starting'
      onStatusChange?.(nextStatus)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error desconocido')
    } finally {
      setLoading(null)
    }
  }

  const isRunning = status === 'running' || status === 'starting'

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 flex-wrap">
        {/* Start */}
        <button
          onClick={() => handleAction('start')}
          disabled={isRunning || loading !== null}
          className={cn(
            'flex items-center gap-1.5 px-3 py-1.5 rounded border text-xs font-ui transition-all duration-150',
            isRunning || loading !== null
              ? 'border-matrix-border text-matrix-muted cursor-not-allowed opacity-50'
              : 'border-matrix-green text-matrix-green hover:bg-matrix-green/10',
          )}
        >
          {loading === 'start' ? (
            <Loader2 className="w-3 h-3 animate-spin" strokeWidth={1.5} />
          ) : (
            <Play className="w-3 h-3" strokeWidth={1.5} />
          )}
          Start
        </button>

        {/* Stop */}
        <button
          onClick={() => handleAction('stop')}
          disabled={!isRunning || loading !== null}
          className={cn(
            'flex items-center gap-1.5 px-3 py-1.5 rounded border text-xs font-ui transition-all duration-150',
            !isRunning || loading !== null
              ? 'border-matrix-border text-matrix-muted cursor-not-allowed opacity-50'
              : 'border-matrix-error text-matrix-error hover:bg-matrix-error/10',
          )}
        >
          {loading === 'stop' ? (
            <Loader2 className="w-3 h-3 animate-spin" strokeWidth={1.5} />
          ) : (
            <Square className="w-3 h-3" strokeWidth={1.5} />
          )}
          Stop
        </button>

        {/* Restart */}
        <button
          onClick={() => handleAction('restart')}
          disabled={!isRunning || loading !== null}
          className={cn(
            'flex items-center gap-1.5 px-3 py-1.5 rounded border text-xs font-ui transition-all duration-150',
            !isRunning || loading !== null
              ? 'border-matrix-border text-matrix-muted cursor-not-allowed opacity-50'
              : 'border-matrix-warning text-matrix-warning hover:bg-matrix-warning/10',
          )}
        >
          {loading === 'restart' ? (
            <Loader2 className="w-3 h-3 animate-spin" strokeWidth={1.5} />
          ) : (
            <RotateCcw className="w-3 h-3" strokeWidth={1.5} />
          )}
          Restart
        </button>
      </div>

      {/* Error */}
      {error && (
        <p className="text-xs text-matrix-error font-ui">{error}</p>
      )}
    </div>
  )
}
