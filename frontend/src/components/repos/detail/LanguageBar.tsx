import { cn } from '@/lib/utils'

// Colores predefinidos por lenguaje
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
}

// Genera un color de relleno para lenguajes sin color definido
function hashColor(str: string): string {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash)
  }
  const h = Math.abs(hash) % 360
  return `hsl(${h}, 45%, 45%)`
}

function getLangColor(lang: string): string {
  return LANG_COLORS[lang] ?? hashColor(lang)
}

interface LanguageBarProps {
  languages: Record<string, number>
  className?: string
}

export function LanguageBar({ languages, className }: LanguageBarProps) {
  if (!languages || Object.keys(languages).length === 0) return null

  const total = Object.values(languages).reduce((a, b) => a + b, 0)
  if (total === 0) return null

  // Ordena por bytes descendente
  const sorted = Object.entries(languages).sort(([, a], [, b]) => b - a)

  // Agrupa los menores si hay más de 6
  const MAX_LANGS = 6
  let entries: Array<[string, number]>

  if (sorted.length > MAX_LANGS) {
    const top = sorted.slice(0, MAX_LANGS)
    const otherBytes = sorted.slice(MAX_LANGS).reduce((sum, [, v]) => sum + v, 0)
    entries = [...top, ['Other', otherBytes]]
  } else {
    entries = sorted
  }

  const percentages = entries.map(([lang, bytes]) => ({
    lang,
    bytes,
    pct: (bytes / total) * 100,
  }))

  return (
    <div className={cn('space-y-2', className)}>
      {/* Barra apilada */}
      <div className="flex h-2 rounded-full overflow-hidden gap-px">
        {percentages.map(({ lang, pct }) => (
          <div
            key={lang}
            className="h-full rounded-sm first:rounded-l-full last:rounded-r-full"
            style={{ width: `${pct}%`, backgroundColor: getLangColor(lang) }}
            title={`${lang}: ${pct.toFixed(1)}%`}
          />
        ))}
      </div>

      {/* Leyenda */}
      <div className="flex flex-wrap gap-3">
        {percentages.map(({ lang, pct }) => (
          <div key={lang} className="flex items-center gap-1.5">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: getLangColor(lang) }}
            />
            <span className="text-xs text-matrix-muted font-ui">
              {lang}
            </span>
            <span className="text-xs text-matrix-muted-2 font-mono">
              {pct.toFixed(1)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
