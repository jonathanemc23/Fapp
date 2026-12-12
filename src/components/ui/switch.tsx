import { cn } from '@/utils/cn'

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn('relative h-7 w-12 shrink-0 rounded-full transition', checked ? 'bg-positive' : 'bg-border')}
    >
      <span className={cn('absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow transition', checked && 'translate-x-5')} />
    </button>
  )
}
