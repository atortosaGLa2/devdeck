const WS_BASE = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:8000'

export function createWebSocket(path: string): WebSocket {
  return new WebSocket(`${WS_BASE}${path}`)
}

export function subscribeToLogs(
  containerId: string,
  onMessage: (line: string) => void,
  onClose?: () => void,
): WebSocket {
  const ws = createWebSocket(`/ws/logs/${containerId}`)
  ws.onmessage = (e) => onMessage(e.data as string)
  if (onClose) ws.onclose = onClose
  return ws
}

export function subscribeToTerminal(
  containerId: string,
  onMessage: (data: string) => void,
  onClose?: () => void,
): WebSocket {
  const ws = createWebSocket(`/ws/terminal/${containerId}`)
  ws.onmessage = (e) => onMessage(e.data as string)
  if (onClose) ws.onclose = onClose
  return ws
}
