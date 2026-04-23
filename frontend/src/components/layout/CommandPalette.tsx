'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import * as Dialog from '@radix-ui/react-dialog'
import { Search, Github, X } from 'lucide-react'
import { fuzzySearchRepos } from '@/lib/fuzzy'
import { useRepos } from '@/hooks/useRepos'
import type { Repo } from '@/types'
import { cn } from '@/lib/utils'

// Colores de lenguaje predefinidos
const LANG_COLORS: Record<string, string> = {
  TypeScript: '#3178c6',
  JavaScript: '#f1e05a',
  Python: '#3572A5',
  Go: '#00ADD8',
  Rust: '#dea584',
  Java: '#b07219',
  'C++': '#f34b7d',
  C: '#555555',
  Ruby: '#701516',
  PHP: '#4F5D95',
  Swift: '#F05138',
  Kotlin: '#A97BFF',
  Shell: '#89e051',
  HTML: '#e34c26',
  CSS: '#563d7c',
}

function SourceBadge({ source }: { source: string }) {
  if (source === 'github') {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-ui bg-blue-950/50 text-blue-400 border border-blue-900/40">
        <Github className="w-2.5 h-2.5" strokeWidth={1.5} />
        GitHub
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-ui bg-orange-950/50 text-orange-400 border border-orange-900/40">
      <span className="w-2.5 h-2.5 flex items-center justify-center text-[8px] font-bold">G</span>
      Gitea
    </span>
  )
}

export function CommandPalette() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const router = useRouter()

  const { repos } = useRepos()

  // Abre con Cmd+K / Ctrl+K
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  // Focus en el input al abrir
  useEffect(() => {
    if (open) {
      setQuery('')
      setSelected(0)
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }, [open])

  const results: Repo[] = query.trim()
    ? fuzzySearchRepos(repos, query).slice(0, 8)
    : repos.slice(0, 8)

  const navigateToRepo = useCallback(
    (repo: Repo) => {
      router.push(`/repos/${repo.source}/${encodeURIComponent(repo.full_name)}`)
      setOpen(false)
    },
    [router],
  )

  // Navegación con teclado
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelected((v) => Math.min(v + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelected((v) => Math.max(v - 1, 0))
    } else if (e.key === 'Enter' && results[selected]) {
      navigateToRepo(results[selected])
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/60 backdrop-blur-[2px] z-50 animate-in fade-in-0 duration-150" />
        <Dialog.Content
          className="fixed left-1/2 top-[20%] -translate-x-1/2 w-full max-w-[560px] z-50 outline-none"
          onKeyDown={handleKeyDown}
        >
          <div className="bg-matrix-surface border border-matrix-border-2 rounded-xl shadow-green-glow overflow-hidden">
            {/* Input de búsqueda */}
            <div className="flex items-center gap-3 px-4 py-3 border-b border-matrix-border">
              <Search className="w-4 h-4 text-matrix-muted shrink-0" strokeWidth={1.5} />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setSelected(0)
                }}
                placeholder="Buscar repos, acciones…"
                className="flex-1 bg-transparent text-matrix-text text-sm font-ui placeholder:text-matrix-muted outline-none"
              />
              {query && (
                <button
                  onClick={() => setQuery('')}
                  className="text-matrix-muted hover:text-matrix-text transition-colors duration-150"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              )}
              <kbd className="text-[10px] text-matrix-muted font-ui border border-matrix-border rounded px-1 py-0.5">
                ESC
              </kbd>
            </div>

            {/* Resultados */}
            <div className="max-h-[360px] overflow-y-auto">
              {results.length === 0 ? (
                <div className="px-4 py-8 text-center text-matrix-muted text-sm font-ui">
                  Sin resultados para &ldquo;{query}&rdquo;
                </div>
              ) : (
                <ul className="p-1">
                  {results.map((repo, i) => (
                    <li key={`${repo.source}:${repo.full_name}`}>
                      <button
                        className={cn(
                          'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-all duration-150',
                          i === selected
                            ? 'bg-matrix-surface-2 border border-matrix-border'
                            : 'hover:bg-matrix-surface-2',
                        )}
                        onClick={() => navigateToRepo(repo)}
                        onMouseEnter={() => setSelected(i)}
                      >
                        {/* Nombre del repo */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-mono text-matrix-text truncate">
                              {repo.full_name}
                            </span>
                            <SourceBadge source={repo.source} />
                          </div>
                          {repo.description && (
                            <p className="text-xs text-matrix-muted font-ui truncate mt-0.5">
                              {repo.description}
                            </p>
                          )}
                        </div>

                        {/* Lenguaje */}
                        {repo.language && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{
                                backgroundColor: LANG_COLORS[repo.language] ?? '#888888',
                              }}
                            />
                            <span className="text-xs text-matrix-muted font-ui">
                              {repo.language}
                            </span>
                          </div>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center gap-3 px-4 py-2 border-t border-matrix-border bg-matrix-bg/40">
              <span className="text-[10px] text-matrix-muted font-ui">
                <kbd className="border border-matrix-border rounded px-1 py-0.5 mr-1">↑↓</kbd>
                navegar
              </span>
              <span className="text-[10px] text-matrix-muted font-ui">
                <kbd className="border border-matrix-border rounded px-1 py-0.5 mr-1">↵</kbd>
                abrir
              </span>
              <span className="ml-auto text-[10px] text-matrix-muted font-ui">
                {results.length} resultado{results.length !== 1 ? 's' : ''}
              </span>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
