import { cn } from '@/utils/cn'

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T
  onChange: (v: T) => void
  options: Array<{ value: T; label: string; activeClass?: string }>
  className?: string
}) {
  return (
    <div role="radiogroup" className={cn('grid gap-1 rounded-xl bg-surface-2 p-1', className)} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'h-9 rounded-lg text-sm font-medium text-muted transition',
            value === o.value && cn('bg-surface text-ink shadow-sm', o.activeClass),
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
