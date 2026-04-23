import { formatDistanceToNow } from 'date-fns'
import { es } from 'date-fns/locale'
import type { Commit } from '@/types'
import { cn } from '@/lib/utils'

// Avatar con fallback a iniciales
function Avatar({ src, name }: { src: string; name: string }) {
  const initials = name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <div className="w-7 h-7 rounded-full overflow-hidden border border-matrix-border shrink-0 flex items-center justify-center bg-matrix-surface-2">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={name}
          className="w-full h-full object-cover"
          onError={(e) => {
            // Fallback a iniciales si la imagen falla
            const target = e.currentTarget as HTMLImageElement
            target.style.display = 'none'
          }}
        />
      ) : (
        <span className="text-[10px] font-mono text-matrix-muted">{initials || '?'}</span>
      )}
    </div>
  )
}

interface CommitListProps {
  commits: Commit[]
  loading?: boolean
}

function CommitSkeleton() {
  return (
    <div className="flex items-start gap-3 py-3 border-b border-matrix-border">
      <div className="w-7 h-7 rounded-full shimmer shrink-0" />
      <div className="flex-1 space-y-1.5">
        <div className="h-3.5 w-3/4 shimmer rounded" />
        <div className="h-3 w-1/2 shimmer rounded" />
      </div>
      <div className="h-3 w-14 shimmer rounded" />
    </div>
  )
}

export function CommitList({ commits, loading = false }: CommitListProps) {
  if (loading) {
    return (
      <div className="divide-y divide-matrix-border">
        {Array.from({ length: 6 }).map((_, i) => (
          <CommitSkeleton key={i} />
        ))}
      </div>
    )
  }

  if (commits.length === 0) {
    return (
      <p className="text-sm text-matrix-muted font-ui text-center py-8">
        Sin commits disponibles.
      </p>
    )
  }

  return (
    <div className="divide-y divide-matrix-border">
      {commits.map((commit) => {
        const timeAgo = commit.committed_at
          ? formatDistanceToNow(new Date(commit.committed_at), { addSuffix: true, locale: es })
          : null

        // Trunca el mensaje a 80 caracteres
        const firstLine = commit.message.split('\n')[0]
        const truncated = firstLine.length > 80 ? firstLine.slice(0, 79) + '…' : firstLine

        return (
          <div
            key={commit.sha}
            className="flex items-start gap-3 py-3 hover:bg-matrix-surface-2/40 transition-colors duration-100 px-1 -mx-1 rounded"
          >
            <Avatar src={commit.author.avatar} name={commit.author.name} />

            <div className="flex-1 min-w-0">
              <p className="text-sm text-matrix-text font-ui truncate">{truncated}</p>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-xs text-matrix-muted font-ui">{commit.author.name}</span>
                {timeAgo && (
                  <span className="text-xs text-matrix-muted-2 font-ui">· {timeAgo}</span>
                )}
              </div>
            </div>

            {/* SHA corto */}
            <a
              href={commit.diff_url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-xs text-matrix-green hover:underline shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              {commit.short_sha}
            </a>
          </div>
        )
      })}
    </div>
  )
}
