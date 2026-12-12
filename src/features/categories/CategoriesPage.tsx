import { useState } from 'react'
import { Plus } from 'lucide-react'
import { PageHeader, Panel, Section } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { IconBadge } from '@/components/common/icons'
import { useCategories } from '@/hooks/useData'
import type { Category, CategoryKind } from '@/types/domain'
import { CategorySheet } from './CategorySheet'
import { t } from '@/i18n'
import { categoryName } from '@/i18n/names'

export function CategoriesPage() {
  const categories = useCategories()
  const [kind, setKind] = useState<CategoryKind>('expense')
  const [sheet, setSheet] = useState<{ open: boolean; edit?: Category; key: number }>({ open: false, key: 0 })
  const list = categories?.filter((c) => c.kind === kind) ?? []
  const row = (c: Category) => (
    <button key={c.id} type="button" onClick={() => setSheet((s) => ({ open: true, edit: c, key: s.key + 1 }))} className="flex w-full items-center gap-3 px-4 py-3 text-left">
      <IconBadge icon={c.icon} color={c.color} />
      <span className="flex-1 text-[15px] font-medium">{categoryName(c)}</span>
      {!c.isActive && <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] text-muted">{t('cat.inactive')}</span>}
    </button>
  )
  return (
    <>
      <PageHeader
        title={t('cat.title')}
        back
        action={
          <Button size="sm" onClick={() => setSheet((s) => ({ open: true, key: s.key + 1 }))}>
            <Plus /> {t('common.new')}
          </Button>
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
      <Section>
        <Panel className="divide-y divide-border">{list.map(row)}</Panel>
      </Section>
      <CategorySheet key={sheet.key} open={sheet.open} edit={sheet.edit} defaultKind={kind} onOpenChange={(o) => setSheet((s) => ({ ...s, open: o }))} />
    </>
  )
}
