'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  Settings,
  ChevronLeft,
  ChevronRight,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { Cursor } from '@/components/fx/Cursor'
import { cn } from '@/lib/utils'

const NAV_ITEMS = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/settings', label: 'Settings', icon: Settings },
]

export function Sidebar() {
  const pathname = usePathname()
  const [collapsed, setCollapsed] = useState(false)
  const [apiOnline, setApiOnline] = useState<boolean | null>(null)

  // Verifica el estado de la API al montar
  useEffect(() => {
    const check = async () => {
      try {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/health`,
          { cache: 'no-store' },
        )
        setApiOnline(res.ok)
      } catch {
        setApiOnline(false)
      }
    }
    check()
    const id = setInterval(check, 30_000)
    return () => clearInterval(id)
  }, [])

  return (
    <aside
      className={cn(
        'relative flex flex-col bg-matrix-surface border-r border-matrix-border transition-all duration-150 shrink-0',
        collapsed ? 'w-[60px]' : 'w-[240px]',
      )}
    >
      {/* Logo */}
      <div
        className={cn(
          'flex items-center gap-2 px-4 py-4 border-b border-matrix-border',
          collapsed && 'justify-center px-0',
        )}
      >
        <span className="font-mono font-bold text-matrix-green text-sm tracking-widest">
          {collapsed ? 'DD' : 'DevDeck'}
        </span>
        {!collapsed && <Cursor />}
      </div>

      {/* Navegación */}
      <nav className="flex-1 flex flex-col gap-1 p-2 mt-2">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href
          return (
            <Link
              key={href}
              href={href}
              title={collapsed ? label : undefined}
              className={cn(
                'flex items-center gap-3 px-3 py-2 rounded-md text-sm font-ui transition-all duration-150 group',
                active
                  ? 'bg-matrix-surface-2 text-matrix-green border border-matrix-border-2'
                  : 'text-matrix-muted hover:text-matrix-text hover:bg-matrix-surface-2',
                collapsed && 'justify-center px-0',
              )}
            >
              <Icon
                className={cn(
                  'w-4 h-4 shrink-0 transition-all duration-150',
                  active ? 'text-matrix-green' : 'group-hover:text-matrix-text',
                )}
                strokeWidth={1.5}
              />
              {!collapsed && (
                <span className={active ? 'text-matrix-green' : ''}>{label}</span>
              )}
              {/* indicador activo en borde izquierdo */}
              {active && !collapsed && (
                <span className="ml-auto w-1 h-1 rounded-full bg-matrix-green" />
              )}
            </Link>
          )
        })}
      </nav>

      {/* Estado de conexión API */}
      <div
        className={cn(
          'flex items-center gap-2 px-3 py-3 border-t border-matrix-border',
          collapsed && 'justify-center',
        )}
        title={`API ${apiOnline === null ? 'checking…' : apiOnline ? 'online' : 'offline'}`}
      >
        {apiOnline === true ? (
          <Wifi className="w-3 h-3 text-matrix-green shrink-0" strokeWidth={1.5} />
        ) : (
          <WifiOff className="w-3 h-3 text-matrix-error shrink-0" strokeWidth={1.5} />
        )}
        {!collapsed && (
          <span
            className={cn(
              'text-xs font-ui',
              apiOnline === null
                ? 'text-matrix-muted'
                : apiOnline
                  ? 'text-matrix-green'
                  : 'text-matrix-error',
            )}
          >
            {apiOnline === null ? 'connecting…' : apiOnline ? 'API online' : 'API offline'}
          </span>
        )}
      </div>

      {/* Botón colapsar */}
      <button
        onClick={() => setCollapsed((v) => !v)}
        className="absolute -right-3 top-[72px] z-10 flex items-center justify-center w-6 h-6 rounded-full bg-matrix-surface border border-matrix-border-2 text-matrix-muted hover:text-matrix-green hover:border-matrix-green transition-all duration-150"
        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {collapsed ? (
          <ChevronRight className="w-3 h-3" strokeWidth={1.5} />
        ) : (
          <ChevronLeft className="w-3 h-3" strokeWidth={1.5} />
        )}
      </button>
    </aside>
  )
}
