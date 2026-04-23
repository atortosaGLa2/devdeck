'use client'

import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

interface EmbeddedTerminalProps {
  containerId: string
  className?: string
}

// Tema Matrix para xterm
const MATRIX_THEME = {
  background: '#0a0a0a',
  foreground: '#e6e6e6',
  cursor: '#00ff41',
  cursorAccent: '#0a0a0a',
  selectionBackground: 'rgba(0,255,65,0.2)',
  black: '#0a0a0a',
  red: '#ff4444',
  green: '#00ff41',
  yellow: '#ffaa00',
  blue: '#4488ff',
  magenta: '#aa44ff',
  cyan: '#00cccc',
  white: '#e6e6e6',
  brightBlack: '#555555',
  brightRed: '#ff6666',
  brightGreen: '#44ff66',
  brightYellow: '#ffcc44',
  brightBlue: '#66aaff',
  brightMagenta: '#cc66ff',
  brightCyan: '#44dddd',
  brightWhite: '#ffffff',
}

export function EmbeddedTerminal({ containerId, className }: EmbeddedTerminalProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  // Guardamos referencias a los objetos de xterm para cleanup
  const termRef = useRef<{ dispose: () => void } | null>(null)
  const wsRef = useRef<WebSocket | null>(null)

  useEffect(() => {
    if (!containerRef.current) return

    let disposed = false

    // Importación dinámica para evitar SSR con xterm
    const initTerminal = async () => {
      const { Terminal } = await import('xterm')
      const { FitAddon } = await import('xterm-addon-fit')

      if (disposed || !containerRef.current) return

      // Inicializa el terminal
      const term = new Terminal({
        theme: MATRIX_THEME,
        fontFamily: 'JetBrains Mono, Fira Code, monospace',
        fontSize: 13,
        lineHeight: 1.4,
        cursorBlink: true,
        cursorStyle: 'block',
        convertEol: true,
        scrollback: 5000,
      })

      const fitAddon = new FitAddon()
      term.loadAddon(fitAddon)
      term.open(containerRef.current)
      fitAddon.fit()

      termRef.current = term

      // Conecta al WebSocket del terminal
      const wsBase = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:8000'
      const ws = new WebSocket(`${wsBase}/ws/terminal/${containerId}`)
      wsRef.current = ws

      ws.onopen = () => {
        term.writeln('\r\x1b[32m[DevDeck] Terminal conectada.\x1b[0m\r\n')
        fitAddon.fit()
      }

      ws.onmessage = (e) => {
        term.write(e.data as string)
      }

      ws.onclose = () => {
        term.writeln('\r\n\x1b[33m[DevDeck] Conexión cerrada.\x1b[0m')
      }

      ws.onerror = () => {
        term.writeln('\r\n\x1b[31m[DevDeck] Error de conexión.\x1b[0m')
      }

      // Input del usuario → WebSocket
      term.onData((data) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(data)
        }
      })

      // Redimensiona el terminal con la ventana
      const handleResize = () => fitAddon.fit()
      window.addEventListener('resize', handleResize)

      return () => {
        window.removeEventListener('resize', handleResize)
      }
    }

    initTerminal()

    return () => {
      disposed = true
      wsRef.current?.close()
      termRef.current?.dispose()
    }
  }, [containerId])

  return (
    <div
      className={cn(
        'rounded-lg border border-matrix-border overflow-hidden bg-matrix-bg',
        className,
      )}
    >
      {/* Barra de título estilo terminal */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-matrix-border bg-matrix-surface">
        <div className="flex gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-matrix-error opacity-60" />
          <span className="w-2.5 h-2.5 rounded-full bg-matrix-warning opacity-60" />
          <span className="w-2.5 h-2.5 rounded-full bg-matrix-green opacity-60" />
        </div>
        <span className="text-xs font-mono text-matrix-muted ml-2">
          terminal — {containerId.slice(0, 12)}
        </span>
      </div>

      {/* Contenedor del terminal xterm */}
      <div ref={containerRef} className="h-80 p-1" />
    </div>
  )
}
