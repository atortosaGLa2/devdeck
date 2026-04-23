'use client'

import { useState, useMemo } from 'react'
import { MatrixRain } from '@/components/fx/MatrixRain'
import { Typewriter } from '@/components/fx/Typewriter'
import { KpiBar } from '@/components/kpis/KpiBar'
import { FilterBar } from '@/components/repos/FilterBar'
import { RepoGrid } from '@/components/repos/RepoGrid'
import { useRepos } from '@/hooks/useRepos'
import type { RepoFilters } from '@/types'

export default function HomePage() {
  const [filters, setFilters] = useState<RepoFilters>({})
  const { repos, isLoading } = useRepos(filters)

  // Extrae los lenguajes únicos de todos los repos para el FilterBar
  const availableLanguages = useMemo(() => {
    const langs = new Set<string>()
    repos.forEach((r) => {
      if (r.language) langs.add(r.language)
    })
    return Array.from(langs).sort()
  }, [repos])

  return (
    <div className="space-y-6 min-h-full">
      {/* Hero con MatrixRain de fondo */}
      <div className="relative rounded-xl overflow-hidden border border-matrix-border bg-matrix-surface">
        {/* Canvas rain — absolutamente posicionado y muy sutil */}
        <div className="absolute inset-0 pointer-events-none">
          <MatrixRain
            width={1200}
            height={96}
            opacity={0.06}
            className="w-full h-full object-cover"
          />
        </div>

        {/* Contenido del hero */}
        <div className="relative z-10 px-6 py-5">
          <h1 className="text-2xl font-mono font-bold text-matrix-text">
            <Typewriter text="DevDeck_" speed={60} />
          </h1>
          <p className="text-sm text-matrix-muted font-ui mt-1">
            Panel unificado de repositorios GitHub + Gitea
          </p>
        </div>
      </div>

      {/* KPIs */}
      <KpiBar />

      {/* Filtros */}
      <FilterBar
        filters={filters}
        onChange={setFilters}
        availableLanguages={availableLanguages}
      />

      {/* Grid de repos */}
      <RepoGrid repos={repos} filters={filters} loading={isLoading} />
    </div>
  )
}
