import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Plus, Wallet } from 'lucide-react'
import { PageHeader, Panel, Section } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/common/EmptyState'
import { IconBadge } from '@/components/common/icons'
import { Money } from '@/components/common/Money'
import { useAccounts, useBalances, useTransactions } from '@/hooks/useData'
import type { Account } from '@/types/domain'
import { AccountSheet } from './AccountSheet'
import { t } from '@/i18n'

export function AccountsPage() {
  const accounts = useAccounts()
  const txs = useTransactions()
  const balances = useBalances(accounts, txs)
  const [params, setParams] = useSearchParams()
  const [sheet, setSheet] = useState<{ open: boolean; edit?: Account; key: number }>({ open: false, key: 0 })

  useEffect(() => {
    if (params.get('nueva') === '1') {
      setSheet((s) => ({ open: true, key: s.key + 1 }))
      setParams({}, { replace: true })
    }
  }, [params, setParams])

  const active = accounts?.filter((a) => a.isActive) ?? []
  const inactive = accounts?.filter((a) => !a.isActive) ?? []
  const openNew = () => setSheet((s) => ({ open: true, key: s.key + 1 }))

  const row = (a: Account) => (
    <div key={a.id} className="flex items-center gap-3 px-4 py-3">
      <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => setSheet((s) => ({ open: true, edit: a, key: s.key + 1 }))}>
        <IconBadge icon={a.icon} color={a.color} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-medium">{a.name}</span>
          <span className="block text-[13px] text-muted">
            {t(`acc.types.${a.type}`)} · {a.currency}
          </span>
        </span>
      </button>
      <Link to={`/movimientos?cuenta=${a.id}`} className="text-right">
        <Money value={balances?.get(a.id) ?? 0} currency={a.currency} tone={(balances?.get(a.id) ?? 0) < 0 ? 'negative' : 'none'} className="block text-[15px] font-semibold" />
        <span className="text-[11px] text-primary">{t('acc.viewTx')}</span>
      </Link>
    </div>
  )

  return (
    <>
      <PageHeader
        title={t('acc.title')}
        back
        action={
          <Button size="sm" onClick={openNew}>
            <Plus /> {t('common.new')}
          </Button>
        }
      />
      {accounts && accounts.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title={t('acc.emptyTitle')}
          text={t('acc.emptyText')}
          action={<Button onClick={openNew}>{t('sheet.createAccount')}</Button>}
        />
      ) : (
        <>
          {active.length > 0 && (
            <Section>
              <Panel className="divide-y divide-border">{active.map(row)}</Panel>
            </Section>
          )}
          {inactive.length > 0 && (
            <Section title={t('acc.inactive')}>
              <Panel className="divide-y divide-border opacity-70">{inactive.map(row)}</Panel>
            </Section>
          )}
        </>
      )}
      <AccountSheet key={sheet.key} open={sheet.open} edit={sheet.edit} onOpenChange={(o) => setSheet((s) => ({ ...s, open: o }))} />
    </>
  )
}
