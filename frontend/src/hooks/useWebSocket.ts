'use client'

import { useEffect, useRef, useState } from 'react'
import { createWebSocket } from '@/lib/ws'

type WsStatus = 'connecting' | 'open' | 'closed' | 'error'

export function useWebSocket(path: string | null) {
  const wsRef = useRef<WebSocket | null>(null)
  const [messages, setMessages] = useState<string[]>([])
  const [status, setStatus] = useState<WsStatus>('closed')

  useEffect(() => {
    if (!path) return

    setStatus('connecting')
    const ws = createWebSocket(path)
    wsRef.current = ws

    ws.onopen = () => setStatus('open')
    ws.onmessage = (e) => setMessages((prev) => [...prev, e.data as string])
    ws.onclose = () => setStatus('closed')
    ws.onerror = () => setStatus('error')

    return () => {
      ws.close()
    }
  }, [path])

  const send = (data: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(data)
    }
  }

  const clear = () => setMessages([])

  return { messages, status, send, clear }
}
