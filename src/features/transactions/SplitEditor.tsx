import { Plus, Users, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Money } from '@/components/common/Money'
import { MoneyField } from '@/components/common/MoneyField'
import type { CurrencyCode, Person } from '@/types/domain'
import { t } from '@/i18n'

export interface SplitRow {
  key: string
  personId?: string
  name: string
  amount: number | null
  /** Already paid back (editing only): the amount can't go below it. */
  paid: number
}

/**
 * "Split with others": who shares this expense and how much of it is theirs.
 * What they owe is tracked under Reimbursements; your own share is what reports count.
 */
export function SplitEditor({
  on,
  onToggle,
  rows,
  onRows,
  total,
  currency,
  people,
}: {
  on: boolean
  onToggle: (v: boolean) => void
  rows: SplitRow[]
  onRows: (r: SplitRow[]) => void
  total: number | null
  currency: CurrencyCode
  people: Person[]
}) {
  const others = rows.reduce((s, r) => s + (r.amount ?? 0), 0)
  const mine = (total ?? 0) - others
  const patch = (key: string, p: Partial<SplitRow>) => onRows(rows.map((r) => (r.key === key ? { ...r, ...p } : r)))
  const add = () => onRows([...rows, { key: crypto.randomUUID(), name: '', amount: null, paid: 0 }])
  // Equal parts; any remainder from rounding stays with you (or with the first person if you're left out).
  const splitEqually = (includeMe: boolean) => {
    if (!total || !rows.length) return
    const n = rows.length + (includeMe ? 1 : 0)
    const each = Math.floor(total / n)
    const extra = includeMe ? 0 : total - each * n
    onRows(rows.map((r, i) => ({ ...r, amount: each + (i === 0 ? extra : 0) })))
  }

  return (
    <div className="rounded-2xl bg-surface">
      <div className="flex items-center gap-3 px-4 py-3">
        <Users className="size-5 text-muted" />
        <span className="flex-1">
          <span className="block text-[15px] font-medium">{t('split.title')}</span>
          {!on && <span className="block text-xs text-muted">{t('split.hint')}</span>}
        </span>
        <Switch
          checked={on}
          onChange={(v) => {
            onToggle(v)
            if (v && !rows.length) add()
          }}
          label={t('split.title')}
        />
      </div>
      {on && (
        <div className="space-y-3 border-t border-border px-4 py-3">
          <datalist id="split-people">
            {people.map((p) => (
              <option key={p.id} value={p.name} />
            ))}
          </datalist>
          {rows.map((r, i) => (
            <div key={r.key}>
              <div className="flex items-center gap-2">
                <Input
                  list="split-people"
                  aria-label={t('split.person', { n: i + 1 })}
                  placeholder={t('split.namePlaceholder')}
                  value={r.name}
                  maxLength={60}
                  disabled={r.paid > 0}
                  onChange={(e) => {
                    const name = e.target.value
                    const match = people.find((p) => p.name.toLocaleLowerCase() === name.trim().toLocaleLowerCase())
                    patch(r.key, { name, personId: match?.id })
                  }}
                  className="h-11 flex-1"
                />
                <MoneyField value={r.amount} onChange={(v) => patch(r.key, { amount: v })} currency={currency} label={t('split.amountFor', { name: r.name || t('split.person', { n: i + 1 }) })} className="h-11 w-32 text-right" />
                <button
                  type="button"
                  disabled={r.paid > 0}
                  aria-label={t('split.remove', { name: r.name || t('split.person', { n: i + 1 }) })}
                  onClick={() => onRows(rows.filter((x) => x.key !== r.key))}
                  className="grid size-9 shrink-0 place-items-center rounded-full text-muted disabled:opacity-30"
                >
                  <X className="size-4" />
                </button>
              </div>
              {r.paid > 0 && (
                <p className="mt-1 text-xs text-positive">
                  {t('split.alreadyPaid')} <Money value={r.paid} currency={currency} />
                </p>
              )}
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" className="h-9 text-[13px]" onClick={add} disabled={rows.length >= 20}>
              <Plus className="size-4" /> {t('split.addPerson')}
            </Button>
            <Button variant="secondary" className="h-9 text-[13px]" onClick={() => splitEqually(true)} disabled={!total || !rows.length}>
              {t('split.equally')}
            </Button>
            <Button variant="secondary" className="h-9 text-[13px]" onClick={() => splitEqually(false)} disabled={!total || !rows.length}>
              {t('split.allTheirs')}
            </Button>
          </div>
          <div className="flex items-baseline justify-between border-t border-border pt-3 text-sm">
            <span className="text-muted">{t('split.yourShare')}</span>
            <Money value={mine} currency={currency} className={`font-semibold ${mine < 0 ? 'text-negative' : ''}`} />
          </div>
          {mine < 0 && <p className="text-xs text-negative">{t('err.shareTotal')}</p>}
          <p className="text-xs text-faint">{t('split.note')}</p>
        </div>
      )}
    </div>
  )
}
