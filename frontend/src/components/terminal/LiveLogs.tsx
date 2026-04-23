'use client'

import { useEffect, useRef, useState } from 'react'
import { useWebSocket } from '@/hooks/useWebSocket'
import { Pause, Play, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface LiveLogsProps {
  containerId: string
  className?: string
}

export function LiveLogs({ containerId, className }: LiveLogsProps) {
  const wsPath = `/ws/logs/${containerId}`
  const { messages, status, clear } = useWebSocket(wsPath)
  const [paused, setPaused] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  // Auto-scroll al último mensaje si no está pausado
  useEffect(() => {
    if (!paused && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, paused])

  const statusColors = {
    connecting: 'text-matrix-warning',
    open: 'text-matrix-green',
    closed: 'text-matrix-muted',
    error: 'text-matrix-error',
  }

  const statusLabels = {
    connecting: 'conectando…',
    open: '● en vivo',
    closed: '○ desconectado',
    error: '✗ error',
  }

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {/* Controles */}
      <div className="flex items-center justify-between">
        <span className={cn('text-xs font-mono', statusColors[status])}>
          {statusLabels[status]}
        </span>
        <div className="flex items-center gap-1.5">
          {/* Limpiar logs */}
          <button
            onClick={clear}
            className="p-1.5 rounded border border-matrix-border text-matrix-muted hover:text-matrix-text hover:border-matrix-border-2 transition-all duration-150"
            title="Limpiar logs"
          >
            <Trash2 className="w-3 h-3" strokeWidth={1.5} />
          </button>
          {/* Pausar/reanudar scroll */}
          <button
            onClick={() => setPaused((v) => !v)}
            className={cn(
              'flex items-center gap-1.5 px-2 py-1 rounded border text-xs font-ui transition-all duration-150',
              paused
                ? 'border-matrix-warning text-matrix-warning'
                : 'border-matrix-border text-matrix-muted hover:border-matrix-border-2',
            )}
          >
            {paused ? (
              <>
                <Play className="w-3 h-3" strokeWidth={1.5} />
                Reanudar
              </>
            ) : (
              <>
                <Pause className="w-3 h-3" strokeWidth={1.5} />
                Pausar
              </>
            )}
          </button>
        </div>
      </div>

      {/* Área de logs */}
      <div
        ref={containerRef}
        className="bg-matrix-bg border border-matrix-border rounded-lg p-3 font-mono text-xs text-matrix-text max-h-80 overflow-y-auto"
      >
        {messages.length === 0 ? (
          <span className="text-matrix-muted">
            {status === 'connecting' ? 'Conectando al contenedor…' : 'Sin logs disponibles.'}
          </span>
        ) : (
          messages.map((line, i) => (
            <div key={i} className="leading-relaxed hover:bg-matrix-surface-2/20 px-1 -mx-1">
              {/* Colorea líneas de error en rojo */}
              <span
                className={
                  /\b(error|err|failed|exception)\b/i.test(line)
                    ? 'text-matrix-error'
                    : /\b(warn|warning)\b/i.test(line)
                      ? 'text-matrix-warning'
                      : 'text-matrix-text'
                }
              >
                {line}
              </span>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {/* Contador */}
      <div className="text-[10px] text-matrix-muted font-ui text-right">
        {messages.length} líneas
        {paused && ' · scroll pausado'}
      </div>
    </div>
  )
}
