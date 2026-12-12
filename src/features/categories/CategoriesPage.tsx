import { useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, Check, Plus } from 'lucide-react'
import { PageHeader, Panel, Section } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { IconBadge } from '@/components/common/icons'
import { useCategories } from '@/hooks/useData'
import type { Category, CategoryKind } from '@/types/domain'
import { CategorySheet } from './CategorySheet'
import { t } from '@/i18n'
import { reorderCategories } from '@/services/categories/categoryService'
import { useToast } from '@/app/ToastProvider'
import { toUserMessage } from '@/db/errors'
import { categoryName } from '@/i18n/names'

type SheetState = { open: boolean; edit?: Category; parentId?: string; key: number }

export function CategoriesPage() {
  const categories = useCategories()
  const [kind, setKind] = useState<CategoryKind>('expense')
  const [sheet, setSheet] = useState<SheetState>({ open: false, key: 0 })
  const open = (s: Omit<SheetState, 'open' | 'key'>) => setSheet((p) => ({ ...s, open: true, key: p.key + 1 }))

  const mains = categories?.filter((c) => c.kind === kind && !c.parentId) ?? []
  const subsOf = (id: string) => categories?.filter((c) => c.parentId === id) ?? []
  const [reordering, setReordering] = useState(false)
  const toast = useToast()
  // Swap with the neighbour and save the whole sibling order at once.
  const move = (list: Category[], index: number, delta: -1 | 1) => {
    const j = index + delta
    if (j < 0 || j >= list.length) return
    const ids = list.map((c) => c.id)
    ;[ids[index], ids[j]] = [ids[j], ids[index]]
    reorderCategories(ids).catch((e) => toast(toUserMessage(e), 'error'))
  }

  return (
    <>
      <PageHeader
        title={t('cat.title')}
        back
        action={
          <div className="flex gap-2">
            <Button size="sm" variant={reordering ? 'primary' : 'secondary'} onClick={() => setReordering((r) => !r)} aria-pressed={reordering}>
              {reordering ? <Check /> : <ArrowUpDown />} {reordering ? t('fields.done') : t('cat.reorder')}
            </Button>
            {!reordering && (
              <Button size="sm" onClick={() => open({})}>
                <Plus /> {t('common.new')}
              </Button>
            )}
          </div>
        }
      />
      <div className="px-5">
        <Segmented
          value={kind}
          onChange={setKind}
          options={[
            { value: 'expense', label: t('cat.expenses') },
            { value: 'income', label: t('cat.incomes') },
          ]}
        />
      </div>
      {reordering && <p className="px-5 pt-3 text-xs text-muted">{t('cat.reorderHint')}</p>}
      <Section>
        {reordering ? (
          <div className="space-y-3">
            {mains.map((c, i) => {
              const subs = subsOf(c.id)
              return (
                <Panel key={c.id} className="overflow-hidden">
                  <div className="flex items-center gap-3 px-4 py-2.5">
                    <IconBadge icon={c.icon} color={c.color} />
                    <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{categoryName(c)}</span>
                    <MoveButtons name={categoryName(c)} first={i === 0} last={i === mains.length - 1} onMove={(d) => move(mains, i, d)} />
                  </div>
                  {subs.length > 1 && (
                    <ul className="border-t border-border">
                      {subs.map((s, j) => (
                        <li key={s.id} className="flex items-center gap-3 py-1.5 pr-4 pl-9">
                          <IconBadge icon={s.icon} color={s.color} size="sm" />
                          <span className="flex-1 truncate text-[14px]">{categoryName(s)}</span>
                          <MoveButtons name={categoryName(s)} first={j === 0} last={j === subs.length - 1} onMove={(d) => move(subs, j, d)} small />
                        </li>
                      ))}
                    </ul>
                  )}
                </Panel>
              )
            })}
          </div>
        ) : (
        <div className="space-y-3">
          {mains.map((c) => {
            const subs = subsOf(c.id)
            return (
              <Panel key={c.id} className="overflow-hidden">
                <button type="button" onClick={() => open({ edit: c })} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-surface-2">
                  <IconBadge icon={c.icon} color={c.color} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold">{categoryName(c)}</span>
                    {subs.length > 0 && <span className="block text-[12px] text-muted">{t('cat.subcount', { n: subs.length })}</span>}
                  </span>
                  {!c.isActive && <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] text-muted">{t('cat.inactive')}</span>}
                </button>
                {subs.length > 0 && (
                  <ul className="border-t border-border">
                    {subs.map((s) => (
                      <li key={s.id}>
                        <button type="button" onClick={() => open({ edit: s })} className="flex w-full items-center gap-3 py-2.5 pr-4 pl-9 text-left active:bg-surface-2">
                          <IconBadge icon={s.icon} color={s.color} size="sm" />
                          <span className={`flex-1 truncate text-[14px] ${s.isActive && c.isActive ? '' : 'text-muted'}`}>{categoryName(s)}</span>
                          {!s.isActive && <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] text-muted">{t('cat.inactive')}</span>}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <button
                  type="button"
                  onClick={() => open({ parentId: c.id })}
                  className="flex w-full items-center gap-2 border-t border-border py-2.5 pl-9 text-[13px] font-medium text-primary active:bg-surface-2"
                >
                  <Plus className="size-4" /> {t('cat.addSub')}
                </button>
              </Panel>
            )
          })}
        </div>
        )}
      </Section>
      <CategorySheet
        key={sheet.key}
        open={sheet.open}
        edit={sheet.edit}
        defaultKind={kind}
        defaultParentId={sheet.parentId}
        defaultColor={categories?.find((c) => c.id === sheet.parentId)?.color}
        onOpenChange={(o) => setSheet((s) => ({ ...s, open: o }))}
      />
    </>
  )
}

function MoveButtons({ name, first, last, onMove, small }: { name: string; first: boolean; last: boolean; onMove: (d: -1 | 1) => void; small?: boolean }) {
  const cls = `grid place-items-center rounded-full bg-surface-2 text-ink transition active:scale-95 disabled:opacity-30 ${small ? 'size-8' : 'size-10'}`
  return (
    <span className="flex shrink-0 gap-1.5">
      <button type="button" className={cls} disabled={first} onClick={() => onMove(-1)} aria-label={t('cat.moveUp', { name })}>
        <ArrowUp className="size-4" />
      </button>
      <button type="button" className={cls} disabled={last} onClick={() => onMove(1)} aria-label={t('cat.moveDown', { name })}>
        <ArrowDown className="size-4" />
      </button>
    </span>
  )
}
