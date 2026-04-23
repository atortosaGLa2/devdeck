import { cn } from '@/lib/utils'

interface CursorProps {
  className?: string
}

export function Cursor({ className }: CursorProps) {
  return (
    <span
      className={cn(
        'inline-block w-2 h-4 bg-matrix-green animate-cursor-blink align-middle',
        className,
      )}
    />
  )
}
