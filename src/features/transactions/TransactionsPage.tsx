import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { List, Search, SlidersHorizontal, X } from 'lucide-react'
import { PageHeader, Panel } from '@/components/layout/PageHeader'
import { EmptyState } from '@/components/common/EmptyState'
import { Money } from '@/components/common/Money'
import { Sheet } from '@/components/ui/drawer'
import { Button } from '@/components/ui/button'
import { Field, Input, Select } from '@/components/ui/input'
import { useOpenTransactionSheet } from '@/app/TransactionSheetProvider'
import { useAccountMap, useAccounts, useCategories, useCategoryMap, useTransactions } from '@/hooks/useData'
import type { Transaction, TransactionType } from '@/types/domain'
import { formatDayHeading } from '@/utils/dates'
import { TransactionRow } from './TransactionRow'
import { useSharingLabels } from './useSharing'
import { attributeSummary } from '@/i18n/fields'
import { fieldsFor } from '@/services/categories/fields'
import { t as tr } from '@/i18n'
import { categoryName, categoryPath } from '@/i18n/names'


interface Filters {
  type: '' | TransactionType
  accountId: string
  categoryId: string
  from: string
  to: string
  sort: 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc'
}
const EMPTY: Filters = { type: '', accountId: '', categoryId: '', from: '', to: '', sort: 'date_desc' }

export function TransactionsPage() {
  const txs = useTransactions()
  const accounts = useAccounts()
  const categories = useCategories()
  const catMap = useCategoryMap(categories)
  const accMap = useAccountMap(accounts)
  const openSheet = useOpenTransactionSheet()
  const [params] = useSearchParams()

  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<Filters>({ ...EMPTY, accountId: params.get('cuenta') ?? '' })
  const sharing = useSharingLabels()
  const [draft, setDraft] = useState<Filters>(filters)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const activeCount = (Object.keys(EMPTY) as Array<keyof Filters>).filter((k) => k !== 'sort' && filters[k] !== EMPTY[k]).length

  const filtered = useMemo(() => {
    if (!txs) return undefined
    const q = query.trim().toLocaleLowerCase()
    const out = txs.filter((t) => {
      if (filters.type && t.type !== filters.type) return false
      if (filters.accountId && t.accountId !== filters.accountId && t.toAccountId !== filters.accountId) return false
      if (filters.categoryId && t.categoryId !== filters.categoryId && catMap.get(t.categoryId ?? '')?.parentId !== filters.categoryId) return false
      if (filters.from && t.date < filters.from) return false
      if (filters.to && t.date > filters.to) return false
      if (q) {
        const cat = catMap.get(t.categoryId ?? '')
        const hay = [t.description, t.notes, cat ? categoryPath(cat, catMap) : '', cat?.name, accMap.get(t.accountId)?.name, attributeSummary(t.attributes, fieldsFor(cat, catMap)), sharing.title(t), sharing.shared(t)]
          .join(' ')
          .toLocaleLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
    const s = filters.sort
    if (s === 'date_asc') out.reverse()
    if (s === 'amount_desc') out.sort((a, b) => b.amount - a.amount)
    if (s === 'amount_asc') out.sort((a, b) => a.amount - b.amount)
    return out
  }, [txs, filters, query, catMap, accMap, sharing])

  const groups = useMemo(() => {
    if (!filtered) return []
    if (filters.sort.startsWith('amount')) return [{ key: 'all', items: filtered }]
    const map = new Map<string, Transaction[]>()
    for (const t of filtered) {
      const list = map.get(t.date) ?? []
      list.push(t)
      map.set(t.date, list)
    }
    return [...map.entries()].map(([key, items]) => ({ key, items }))
  }, [filtered, filters.sort])

  return (
    <>
      <PageHeader title={tr('tx.title')} />
      <div className="flex gap-2 px-5">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-faint" />
          <Input type="search" placeholder={tr('tx.search')} value={query} onChange={(e) => setQuery(e.target.value)} className="h-11 pl-10" aria-label={tr('tx.searchAria')} />
        </div>
        <Button
          variant={activeCount ? 'primary' : 'outline'}
          className="h-11 w-11 px-0"
          aria-label={tr('tx.filters')}
          onClick={() => {
            setDraft(filters)
            setFiltersOpen(true)
          }}
        >
          <SlidersHorizontal />
        </Button>
      </div>
      {activeCount > 0 && (
        <div className="px-5 pt-3">
          <button type="button" onClick={() => setFilters(EMPTY)} className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary">
            {tr(activeCount === 1 ? 'tx.activeFilter' : 'tx.activeFilters', { n: activeCount })} <X className="size-3.5" />
          </button>
        </div>
      )}

      {filtered === undefined ? null : filtered.length === 0 ? (
        <EmptyState
          icon={List}
          title={txs && txs.length > 0 ? tr('tx.noResults') : tr('tx.empty')}
          text={txs && txs.length > 0 ? tr('tx.noResultsText') : tr('tx.emptyText')}
        />
      ) : (
        <div className="space-y-5 px-5 pt-4">
          {groups.map((g) => {
            const dayTotal = g.items.reduce((s, t) => (t.type === 'income' ? s + t.amount : t.type === 'expense' ? s - t.amount : s), 0)
            const sameCurrency = g.items.every((t) => t.currency === g.items[0].currency)
            return (
              <div key={g.key}>
                {g.key !== 'all' && (
                  <div className="mb-1.5 flex items-baseline justify-between px-1">
                    <h3 className="text-[13px] font-semibold text-muted">{formatDayHeading(g.key)}</h3>
                    {sameCurrency && dayTotal !== 0 && <Money value={dayTotal} currency={g.items[0].currency} signed className="text-xs text-faint" />}
                  </div>
                )}
                <Panel className="divide-y divide-border overflow-hidden">
                  {g.items.map((t) => (
                    <TransactionRow
                      key={t.id}
                      tx={t}
                      category={catMap.get(t.categoryId ?? '')}
                      parent={catMap.get(catMap.get(t.categoryId ?? '')?.parentId ?? '')}
                      account={accMap.get(t.accountId)}
                      toAccount={accMap.get(t.toAccountId ?? '')}
                      onClick={() => openSheet({ edit: t })}
                      label={sharing.title(t)}
                      shared={sharing.shared(t)}
                    />
                  ))}
                </Panel>
              </div>
            )
          })}
          <p className="pb-2 text-center text-xs text-faint">{tr('tx.count', { n: filtered.length })}</p>
        </div>
      )}

      <Sheet
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        title={tr('tx.filters')}
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" size="lg" className="flex-1" onClick={() => setDraft(EMPTY)}>
              {tr('tx.clear')}
            </Button>
            <Button
              size="lg"
              className="flex-1"
              onClick={() => {
                setFilters(draft)
                setFiltersOpen(false)
              }}
            >
              {tr('tx.apply')}
            </Button>
          </div>
        }
      >
        <div className="space-y-4 pb-2">
          <Field label={tr('tx.type')} htmlFor="f-type">
            <Select id="f-type" value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value as Filters['type'], categoryId: '' })}>
              <option value="">{tr('common.all')}</option>
              <option value="expense">{tr('tx.types.expense')}</option>
              <option value="income">{tr('tx.types.income')}</option>
              <option value="transfer">{tr('tx.types.transfer')}</option>
              <option value="refund">{tr('tx.types.refund')}</option>
              <option value="reimbursement">{tr('tx.types.reimbursement')}</option>
            </Select>
          </Field>
          <Field label={tr('tx.account')} htmlFor="f-acc">
            <Select id="f-acc" value={draft.accountId} onChange={(e) => setDraft({ ...draft, accountId: e.target.value })}>
              <option value="">{tr('common.all')}</option>
              {accounts?.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={tr('tx.category')} htmlFor="f-cat">
            <Select id="f-cat" value={draft.categoryId} onChange={(e) => setDraft({ ...draft, categoryId: e.target.value })}>
              <option value="">{tr('common.all')}</option>
              {categories
                ?.filter((c) => !c.parentId && (!draft.type || draft.type === 'transfer' || c.kind === (draft.type === 'income' ? 'income' : 'expense')))
                .flatMap((c) => [
                  <option key={c.id} value={c.id}>
                    {c.kind === 'income' ? '↑ ' : ''}
                    {categoryName(c)}
                  </option>,
                  ...categories
                    .filter((s) => s.parentId === c.id)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {'\u00a0\u00a0\u00a0\u00a0'}
                        {categoryName(s)}
                      </option>
                    )),
                ])}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={tr('period.from')} htmlFor="f-from">
              <Input id="f-from" type="date" value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} />
            </Field>
            <Field label={tr('period.to')} htmlFor="f-to">
              <Input id="f-to" type="date" value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} />
            </Field>
          </div>
          <Field label={tr('tx.sort')} htmlFor="f-sort">
            <Select id="f-sort" value={draft.sort} onChange={(e) => setDraft({ ...draft, sort: e.target.value as Filters['sort'] })}>
              <option value="date_desc">{tr('tx.sort.date_desc')}</option>
              <option value="date_asc">{tr('tx.sort.date_asc')}</option>
              <option value="amount_desc">{tr('tx.sort.amount_desc')}</option>
              <option value="amount_asc">{tr('tx.sort.amount_asc')}</option>
            </Select>
          </Field>
        </div>
      </Sheet>
    </>
  )
}

