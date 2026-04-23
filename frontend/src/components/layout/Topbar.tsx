'use client'

import { usePathname } from 'next/navigation'
import { Command } from 'lucide-react'

// Mapeo de rutas a labels legibles
function buildBreadcrumb(pathname: string): string[] {
  if (pathname === '/') return ['Dashboard']
  if (pathname === '/settings') return ['Settings']

  const parts = pathname.split('/').filter(Boolean)
  // /repos/github/owner%2Frepo → ['Repos', 'github', 'owner/repo']
  return parts.map((p, i) => {
    if (i === 0) return p.charAt(0).toUpperCase() + p.slice(1)
    return decodeURIComponent(p)
  })
}

export function Topbar() {
  const pathname = usePathname()
  const crumbs = buildBreadcrumb(pathname)

  return (
    <header className="h-11 flex items-center justify-between px-4 border-b border-matrix-border bg-matrix-surface shrink-0">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-sm font-ui">
        {crumbs.map((crumb, i) => (
          <span key={i} className="flex items-center gap-1.5">
            {i > 0 && <span className="text-matrix-muted-2">/</span>}
            <span
              className={
                i === crumbs.length - 1
                  ? 'text-matrix-text'
                  : 'text-matrix-muted'
              }
            >
              {crumb}
            </span>
          </span>
        ))}
      </nav>

      {/* Hint Cmd+K */}
      <button
        className="flex items-center gap-1.5 px-2.5 py-1 rounded border border-matrix-border text-matrix-muted text-xs font-ui hover:border-matrix-border-2 hover:text-matrix-text transition-all duration-150"
        onClick={() => {
          // Dispara el evento para que CommandPalette lo capture
          window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true }))
        }}
      >
        <Command className="w-3 h-3" strokeWidth={1.5} />
        <span>K</span>
        <span className="text-matrix-muted-2 ml-0.5">Buscar</span>
      </button>
    </header>
  )
}
