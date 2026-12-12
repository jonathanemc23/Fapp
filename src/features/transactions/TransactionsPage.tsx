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
  const [draft, setDraft] = useState<Filters>(filters)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const activeCount = (Object.keys(EMPTY) as Array<keyof Filters>).filter((k) => k !== 'sort' && filters[k] !== EMPTY[k]).length

  const filtered = useMemo(() => {
    if (!txs) return undefined
    const q = query.trim().toLocaleLowerCase('es')
    const out = txs.filter((t) => {
      if (filters.type && t.type !== filters.type) return false
      if (filters.accountId && t.accountId !== filters.accountId && t.toAccountId !== filters.accountId) return false
      if (filters.categoryId && t.categoryId !== filters.categoryId) return false
      if (filters.from && t.date < filters.from) return false
      if (filters.to && t.date > filters.to) return false
      if (q) {
        const hay = [t.description, t.notes, catMap.get(t.categoryId ?? '')?.name, accMap.get(t.accountId)?.name]
          .join(' ')
          .toLocaleLowerCase('es')
        if (!hay.includes(q)) return false
      }
      return true
    })
    const s = filters.sort
    if (s === 'date_asc') out.reverse()
    if (s === 'amount_desc') out.sort((a, b) => b.amount - a.amount)
    if (s === 'amount_asc') out.sort((a, b) => a.amount - b.amount)
    return out
  }, [txs, filters, query, catMap, accMap])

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
      <PageHeader title="Movimientos" />
      <div className="flex gap-2 px-5">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-faint" />
          <Input type="search" placeholder="Buscar" value={query} onChange={(e) => setQuery(e.target.value)} className="h-11 pl-10" aria-label="Buscar movimientos" />
        </div>
        <Button
          variant={activeCount ? 'primary' : 'outline'}
          className="h-11 w-11 px-0"
          aria-label="Filtros"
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
            {activeCount} {activeCount === 1 ? 'filtro activo' : 'filtros activos'} <X className="size-3.5" />
          </button>
        </div>
      )}

      {filtered === undefined ? null : filtered.length === 0 ? (
        <EmptyState
          icon={List}
          title={txs && txs.length > 0 ? 'Sin resultados' : 'Aún no hay movimientos'}
          text={txs && txs.length > 0 ? 'Prueba con otra búsqueda o quita los filtros.' : 'Registra tu primer gasto o ingreso con el botón +.'}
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
                      account={accMap.get(t.accountId)}
                      toAccount={accMap.get(t.toAccountId ?? '')}
                      onClick={() => openSheet({ edit: t })}
                    />
                  ))}
                </Panel>
              </div>
            )
          })}
          <p className="pb-2 text-center text-xs text-faint">{filtered.length} movimientos</p>
        </div>
      )}

      <Sheet
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        title="Filtros"
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" size="lg" className="flex-1" onClick={() => setDraft(EMPTY)}>
              Limpiar
            </Button>
            <Button
              size="lg"
              className="flex-1"
              onClick={() => {
                setFilters(draft)
                setFiltersOpen(false)
              }}
            >
              Aplicar
            </Button>
          </div>
        }
      >
        <div className="space-y-4 pb-2">
          <Field label="Tipo" htmlFor="f-type">
            <Select id="f-type" value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value as Filters['type'], categoryId: '' })}>
              <option value="">Todos</option>
              <option value="expense">Gastos</option>
              <option value="income">Ingresos</option>
              <option value="transfer">Transferencias</option>
              <option value="refund">Reembolsos</option>
            </Select>
          </Field>
          <Field label="Cuenta" htmlFor="f-acc">
            <Select id="f-acc" value={draft.accountId} onChange={(e) => setDraft({ ...draft, accountId: e.target.value })}>
              <option value="">Todas</option>
              {accounts?.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Categoría" htmlFor="f-cat">
            <Select id="f-cat" value={draft.categoryId} onChange={(e) => setDraft({ ...draft, categoryId: e.target.value })}>
              <option value="">Todas</option>
              {categories
                ?.filter((c) => !draft.type || draft.type === 'transfer' || c.kind === (draft.type === 'income' ? 'income' : 'expense'))
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.kind === 'income' ? '↑ ' : ''}
                    {c.name}
                  </option>
                ))}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Desde" htmlFor="f-from">
              <Input id="f-from" type="date" value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} />
            </Field>
            <Field label="Hasta" htmlFor="f-to">
              <Input id="f-to" type="date" value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} />
            </Field>
          </div>
          <Field label="Ordenar por" htmlFor="f-sort">
            <Select id="f-sort" value={draft.sort} onChange={(e) => setDraft({ ...draft, sort: e.target.value as Filters['sort'] })}>
              <option value="date_desc">Fecha, más recientes</option>
              <option value="date_asc">Fecha, más antiguos</option>
              <option value="amount_desc">Monto, mayor a menor</option>
              <option value="amount_asc">Monto, menor a mayor</option>
            </Select>
          </Field>
        </div>
      </Sheet>
    </>
  )
}

