'use client'

import { useEffect, useState } from 'react'
import { Search, X, ChevronDown } from 'lucide-react'
import * as Select from '@radix-ui/react-select'
import type { RepoFilters, RepoSource } from '@/types'
import { cn } from '@/lib/utils'

interface FilterBarProps {
  filters: RepoFilters
  onChange: (filters: RepoFilters) => void
  availableLanguages?: string[]
}

function SelectItem({ value, children }: { value: string; children: React.ReactNode }) {
  return (
    <Select.Item
      value={value}
      className="flex items-center gap-2 px-3 py-1.5 text-sm font-ui text-matrix-text cursor-pointer rounded outline-none hover:bg-matrix-surface-2 data-[highlighted]:bg-matrix-surface-2 data-[highlighted]:text-matrix-green transition-colors duration-100"
    >
      <Select.ItemText>{children}</Select.ItemText>
    </Select.Item>
  )
}

interface MatrixSelectProps {
  value: string
  onValueChange: (v: string) => void
  placeholder: string
  children: React.ReactNode
}

function MatrixSelect({ value, onValueChange, placeholder, children }: MatrixSelectProps) {
  return (
    <Select.Root value={value} onValueChange={onValueChange}>
      <Select.Trigger className="flex items-center gap-2 px-3 py-1.5 rounded border border-matrix-border bg-matrix-surface text-sm font-ui text-matrix-text hover:border-matrix-border-2 transition-all duration-150 outline-none data-[state=open]:border-matrix-green data-[state=open]:text-matrix-green min-w-[120px]">
        <Select.Value placeholder={placeholder} />
        <Select.Icon asChild>
          <ChevronDown className="w-3 h-3 ml-auto shrink-0" strokeWidth={1.5} />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content className="bg-matrix-surface border border-matrix-border-2 rounded-lg shadow-green-glow z-50 overflow-hidden animate-in fade-in-0 slide-in-from-top-1 duration-150">
          <Select.Viewport className="p-1">{children}</Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  )
}

export function FilterBar({ filters, onChange, availableLanguages = [] }: FilterBarProps) {
  const [search, setSearch] = useState(filters.search ?? '')

  // Debounce del search
  useEffect(() => {
    const t = setTimeout(() => {
      if (search !== filters.search) {
        onChange({ ...filters, search: search || undefined })
      }
    }, 300)
    return () => clearTimeout(t)
  }, [search]) // eslint-disable-line react-hooks/exhaustive-deps

  const hasActiveFilters =
    (filters.source && filters.source !== 'all') ||
    filters.language ||
    (filters.sort && filters.sort !== 'updated') ||
    (filters.visibility && filters.visibility !== 'all') ||
    filters.search

  const clearFilters = () => {
    setSearch('')
    onChange({})
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Búsqueda contextual */}
      <div className="flex items-center gap-2 px-3 py-1.5 rounded border border-matrix-border bg-matrix-surface hover:border-matrix-border-2 transition-all duration-150 flex-1 min-w-[180px] max-w-[280px]">
        <Search className="w-3.5 h-3.5 text-matrix-muted shrink-0" strokeWidth={1.5} />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filtrar repos…"
          className="flex-1 bg-transparent text-sm font-ui text-matrix-text placeholder:text-matrix-muted outline-none"
        />
        {search && (
          <button onClick={() => setSearch('')}>
            <X className="w-3 h-3 text-matrix-muted hover:text-matrix-text" strokeWidth={1.5} />
          </button>
        )}
      </div>

      {/* Source */}
      <MatrixSelect
        value={filters.source ?? 'all'}
        onValueChange={(v) => onChange({ ...filters, source: v as RepoSource | 'all' })}
        placeholder="Source"
      >
        <SelectItem value="all">Todos</SelectItem>
        <SelectItem value="github">GitHub</SelectItem>
        <SelectItem value="gitea">Gitea</SelectItem>
      </MatrixSelect>

      {/* Language */}
      <MatrixSelect
        value={filters.language ?? '__all__'}
        onValueChange={(v) => onChange({ ...filters, language: v === '__all__' ? undefined : v })}
        placeholder="Lenguaje"
      >
        <SelectItem value="__all__">Todos</SelectItem>
        {availableLanguages.map((lang) => (
          <SelectItem key={lang} value={lang}>
            {lang}
          </SelectItem>
        ))}
      </MatrixSelect>

      {/* Sort */}
      <MatrixSelect
        value={filters.sort ?? 'updated'}
        onValueChange={(v) => onChange({ ...filters, sort: v as RepoFilters['sort'] })}
        placeholder="Ordenar"
      >
        <SelectItem value="updated">Actualizado</SelectItem>
        <SelectItem value="stars">Estrellas</SelectItem>
        <SelectItem value="name">Nombre</SelectItem>
      </MatrixSelect>

      {/* Toggle visibilidad */}
      <div className="flex items-center rounded border border-matrix-border overflow-hidden">
        {(['all', 'public', 'private'] as const).map((v) => (
          <button
            key={v}
            onClick={() => onChange({ ...filters, visibility: v })}
            className={cn(
              'px-3 py-1.5 text-xs font-ui transition-all duration-150',
              (filters.visibility ?? 'all') === v
                ? 'bg-matrix-surface-2 text-matrix-green'
                : 'text-matrix-muted hover:text-matrix-text',
            )}
          >
            {v === 'all' ? 'Todos' : v === 'public' ? 'Públicos' : 'Privados'}
          </button>
        ))}
      </div>

      {/* Limpiar filtros */}
      {hasActiveFilters && (
        <button
          onClick={clearFilters}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-matrix-border text-xs font-ui text-matrix-muted hover:text-matrix-error hover:border-matrix-error transition-all duration-150"
        >
          <X className="w-3 h-3" strokeWidth={1.5} />
          Limpiar
        </button>
      )}
    </div>
  )
}
