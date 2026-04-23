'use client'

import { useEffect, useState } from 'react'
import { Cursor } from '@/components/fx/Cursor'
import { cn } from '@/lib/utils'

interface TypewriterProps {
  text: string
  speed?: number
  className?: string
}

export function Typewriter({ text, speed = 50, className }: TypewriterProps) {
  const [displayed, setDisplayed] = useState('')
  const [done, setDone] = useState(false)

  useEffect(() => {
    setDisplayed('')
    setDone(false)
    let i = 0

    const interval = setInterval(() => {
      i++
      setDisplayed(text.slice(0, i))
      if (i >= text.length) {
        clearInterval(interval)
        setDone(true)
      }
    }, speed)

    return () => clearInterval(interval)
  }, [text, speed])

  return (
    <span className={cn('font-mono', className)}>
      {displayed}
      {/* muestra cursor siempre mientras escribe, y al terminar lo mantiene */}
      {!done || done ? <Cursor className="ml-0.5" /> : null}
    </span>
  )
}
