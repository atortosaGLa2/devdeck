'use client'

import { useRouter } from 'next/navigation'
import { Star, GitFork, CircleDot, Github, Archive, GitBranch } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { es } from 'date-fns/locale'
import type { Repo } from '@/types'
import { cn } from '@/lib/utils'

// Colores por lenguaje de programación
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
  Dockerfile: '#384d54',
  Makefile: '#427819',
  Vim: '#199f4b',
}

function SourceBadge({ source }: { source: Repo['source'] }) {
  if (source === 'github') {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-ui bg-blue-950/40 text-blue-400 border border-blue-900/30">
        <Github className="w-2.5 h-2.5" strokeWidth={1.5} />
        gh
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-ui bg-orange-950/40 text-orange-400 border border-orange-900/30">
      <span className="text-[8px] font-bold">G</span>
      gitea
    </span>
  )
}

interface RepoCardProps {
  repo: Repo
}

export function RepoCard({ repo }: RepoCardProps) {
  const router = useRouter()

  const handleClick = () => {
    router.push(`/repos/${repo.source}/${encodeURIComponent(repo.full_name)}`)
  }

  const pushedAt = repo.pushed_at
    ? formatDistanceToNow(new Date(repo.pushed_at), { addSuffix: true, locale: es })
    : null

  return (
    <article
      onClick={handleClick}
      className={cn(
        'glass rounded-xl p-4 flex flex-col gap-3 cursor-pointer',
        'hover:border-matrix-border-2 hover:shadow-green-glow-sm',
        'transition-all duration-150 group relative',
      )}
    >
      {/* Cabecera: nombre + badges */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <h3 className="font-mono font-bold text-sm text-matrix-text group-hover:text-matrix-green transition-colors duration-150 truncate">
            {repo.name}
          </h3>
          <p className="text-[11px] text-matrix-muted font-ui">{repo.owner}</p>
        </div>

        {/* Badges superiores derechos */}
        <div className="flex items-center gap-1 shrink-0">
          {repo.archived && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-ui bg-matrix-surface-2 text-matrix-muted border border-matrix-border">
              <Archive className="w-2.5 h-2.5" strokeWidth={1.5} />
              archived
            </span>
          )}
          {repo.fork && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-ui bg-matrix-surface-2 text-matrix-muted border border-matrix-border">
              <GitBranch className="w-2.5 h-2.5" strokeWidth={1.5} />
              fork
            </span>
          )}
          <SourceBadge source={repo.source} />
        </div>
      </div>

      {/* Descripción */}
      {repo.description && (
        <p className="text-xs text-matrix-muted font-ui line-clamp-2 leading-relaxed">
          {repo.description}
        </p>
      )}

      {/* Footer: lenguaje + stats + tiempo */}
      <div className="flex items-center gap-3 mt-auto">
        {/* Lenguaje */}
        {repo.language && (
          <div className="flex items-center gap-1.5">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: LANG_COLORS[repo.language] ?? '#888888' }}
            />
            <span className="text-[11px] text-matrix-muted font-ui">{repo.language}</span>
          </div>
        )}

        <div className="flex items-center gap-3 ml-auto">
          {/* Stars */}
          {repo.stars > 0 && (
            <span className="flex items-center gap-1 text-[11px] text-matrix-muted font-mono">
              <Star className="w-3 h-3" strokeWidth={1.5} />
              {repo.stars}
            </span>
          )}

          {/* Forks */}
          {repo.forks > 0 && (
            <span className="flex items-center gap-1 text-[11px] text-matrix-muted font-mono">
              <GitFork className="w-3 h-3" strokeWidth={1.5} />
              {repo.forks}
            </span>
          )}

          {/* Issues */}
          {repo.open_issues > 0 && (
            <span className="flex items-center gap-1 text-[11px] text-matrix-muted font-mono">
              <CircleDot className="w-3 h-3" strokeWidth={1.5} />
              {repo.open_issues}
            </span>
          )}
        </div>
      </div>

      {/* Tiempo de último push */}
      {pushedAt && (
        <div className="text-[10px] text-matrix-muted-2 font-ui border-t border-matrix-border pt-2 -mx-0 -mb-0">
          Actualizado {pushedAt}
        </div>
      )}
    </article>
  )
}
