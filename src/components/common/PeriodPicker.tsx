import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { PERIOD_LABELS, rangeForPreset, todayISO, type DateRange, type PeriodPreset } from '@/utils/dates'
import { cn } from '@/utils/cn'

export interface PeriodState {
  preset: PeriodPreset
  range: DateRange
}

export function initialPeriod(preset: Exclude<PeriodPreset, 'custom'> = 'this_month'): PeriodState {
  return { preset, range: rangeForPreset(preset) }
}

/** Horizontal chips for the period; "Personalizado" reveals two date inputs. */
export function PeriodPicker({ value, onChange }: { value: PeriodState; onChange: (p: PeriodState) => void }) {
  const [custom, setCustom] = useState<DateRange>(value.preset === 'custom' ? value.range : { start: value.range.start, end: todayISO() })
  return (
    <div>
      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
        {(Object.keys(PERIOD_LABELS) as PeriodPreset[]).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onChange(p === 'custom' ? { preset: p, range: custom } : { preset: p, range: rangeForPreset(p) })}
            className={cn(
              'h-8 shrink-0 rounded-full px-3.5 text-[13px] font-medium transition',
              value.preset === p ? 'bg-ink text-bg' : 'bg-surface text-muted',
            )}
          >
            {PERIOD_LABELS[p]}
          </button>
        ))}
      </div>
      {value.preset === 'custom' && (
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Input
            type="date"
            aria-label="Desde"
            value={custom.start}
            max={custom.end}
            onChange={(e) => {
              if (!e.target.value) return
              const r = { ...custom, start: e.target.value }
              setCustom(r)
              onChange({ preset: 'custom', range: r })
            }}
          />
          <Input
            type="date"
            aria-label="Hasta"
            value={custom.end}
            min={custom.start}
            onChange={(e) => {
              if (!e.target.value) return
              const r = { ...custom, end: e.target.value }
              setCustom(r)
              onChange({ preset: 'custom', range: r })
            }}
          />
        </div>
      )}
    </div>
  )
}
