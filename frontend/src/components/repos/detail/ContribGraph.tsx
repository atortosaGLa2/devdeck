import { cn } from '@/lib/utils'

interface ContribGraphProps {
  className?: string
}

// Placeholder del gráfico de contribuciones
// Se puede reemplazar por datos reales del backend cuando estén disponibles
export function ContribGraph({ className }: ContribGraphProps) {
  // Genera datos simulados de 52 semanas × 7 días
  const weeks = 52
  const days = 7

  // Valores aleatorios para el placeholder visual
  const data = Array.from({ length: weeks }, () =>
    Array.from({ length: days }, () => Math.floor(Math.random() * 5)),
  )

  const intensityClass = (val: number) => {
    if (val === 0) return 'bg-matrix-surface-2'
    if (val === 1) return 'bg-green-950'
    if (val === 2) return 'bg-green-900'
    if (val === 3) return 'bg-green-700'
    return 'bg-matrix-green'
  }

  return (
    <div className={cn('space-y-2', className)}>
      <p className="text-xs text-matrix-muted font-ui">Actividad (últimas 52 semanas)</p>
      <div className="flex gap-0.5 overflow-x-auto">
        {data.map((week, wi) => (
          <div key={wi} className="flex flex-col gap-0.5">
            {week.map((val, di) => (
              <div
                key={di}
                className={cn('w-2.5 h-2.5 rounded-sm transition-colors', intensityClass(val))}
                title={`${val} contribuciones`}
              />
            ))}
          </div>
        ))}
      </div>
      <p className="text-[10px] text-matrix-muted-2 font-ui">
        Placeholder — datos reales disponibles próximamente
      </p>
    </div>
  )
}
