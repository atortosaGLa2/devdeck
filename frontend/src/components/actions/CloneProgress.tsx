'use client'

import { useEffect, useRef } from 'react'
import { useWebSocket } from '@/hooks/useWebSocket'
import { cn } from '@/lib/utils'

interface CloneProgressProps {
  source: string
  id: string
  onComplete?: () => void
}

interface CloneMessage {
  type: 'progress' | 'complete' | 'error'
  percentage?: number
  speed?: string
  eta?: string
  message?: string
}

function parseMessage(raw: string): CloneMessage | null {
  try {
    return JSON.parse(raw) as CloneMessage
  } catch {
    // Si no es JSON, tratar como línea de log
    return { type: 'progress', message: raw }
  }
}

export function CloneProgress({ source, id, onComplete }: CloneProgressProps) {
  // El backend expone /ws/clone/{source}/{owner}/{name}
  // id puede venir como "owner%2Frepo" (URL-encoded) — lo decodificamos para construir la ruta WS
  const decodedId = decodeURIComponent(id)
  const wsPath = `/ws/clone/${source}/${decodedId}`
  const { messages, status } = useWebSocket(wsPath)
  const terminalRef = useRef<HTMLDivElement>(null)

  // Auto-scroll al final
  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight
    }
  }, [messages])

  // Último mensaje procesado
  const lastMessage = messages.length > 0
    ? parseMessage(messages[messages.length - 1])
    : null

  const isComplete = lastMessage?.type === 'complete'
  const isError = lastMessage?.type === 'error' || status === 'error'
  const percentage = lastMessage?.percentage ?? 0

  useEffect(() => {
    if (isComplete) onComplete?.()
  }, [isComplete, onComplete])

  return (
    <div className="space-y-3">
      {/* Barra de progreso */}
      {!isComplete && !isError && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-matrix-muted">
              {status === 'connecting' ? 'Conectando…' : 'Clonando…'}
            </span>
            <div className="flex items-center gap-3">
              {lastMessage?.speed && (
                <span className="text-matrix-muted">{lastMessage.speed}</span>
              )}
              {lastMessage?.eta && (
                <span className="text-matrix-muted">ETA {lastMessage.eta}</span>
              )}
              <span className="text-matrix-green">{percentage}%</span>
            </div>
          </div>
          <div className="h-1 bg-matrix-surface-2 rounded-full overflow-hidden">
            <div
              className="h-full bg-matrix-green rounded-full transition-all duration-300"
              style={{ width: `${percentage}%` }}
            />
          </div>
        </div>
      )}

      {/* Terminal de salida */}
      <div
        ref={terminalRef}
        className={cn(
          'rounded-lg border p-3 font-mono text-xs max-h-48 overflow-y-auto bg-matrix-bg',
          isComplete ? 'border-matrix-green/30' : isError ? 'border-matrix-error/30' : 'border-matrix-border',
        )}
      >
        {messages.length === 0 ? (
          <span className="text-matrix-muted">Esperando conexión…</span>
        ) : (
          messages.map((msg, i) => {
            const parsed = parseMessage(msg)
            const text = parsed?.message ?? msg
            return (
              <div
                key={i}
                className={cn(
                  'leading-relaxed',
                  parsed?.type === 'error' ? 'text-matrix-error' : 'text-matrix-green',
                )}
              >
                {parsed?.type === 'progress' && parsed.percentage !== undefined
                  ? `[${parsed.percentage}%] ${text}`
                  : text}
              </div>
            )
          })
        )}

        {/* Indicador de estado */}
        {isComplete && (
          <div className="text-matrix-green mt-1">✓ Clone completado</div>
        )}
        {isError && (
          <div className="text-matrix-error mt-1">✗ Error en el clone</div>
        )}
      </div>
    </div>
  )
}
