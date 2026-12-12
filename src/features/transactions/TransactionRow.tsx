import { ArrowLeftRight } from 'lucide-react'
import { IconBadge } from '@/components/common/icons'
import { Money } from '@/components/common/Money'
import type { Account, Category, Transaction } from '@/types/domain'
import { t } from '@/i18n'
import { categoryName } from '@/i18n/names'

export function TransactionRow({
  tx,
  category,
  account,
  toAccount,
  onClick,
}: {
  tx: Transaction
  category?: Category
  account?: Account
  toAccount?: Account
  onClick?: () => void
}) {
  const isIncome = tx.type === 'income' || tx.type === 'refund'
  const title =
    tx.description || (tx.type === 'transfer' ? t('tx.transferTo', { name: toAccount?.name ?? t('tx.otherAccount') }) : category ? categoryName(category) : t('chart.uncategorized'))
  const subtitle = tx.type === 'transfer' ? account?.name : [category && tx.description ? categoryName(category) : null, account?.name].filter(Boolean).join(' · ')
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 px-4 py-3 text-left transition active:bg-surface-2">
      {tx.type === 'transfer' ? (
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-2 text-muted">
          <ArrowLeftRight className="size-5" />
        </span>
      ) : (
        <IconBadge icon={category?.icon ?? 'ellipsis'} color={category?.color ?? '#64748b'} />
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium">{title}</span>
        {subtitle && <span className="block truncate text-[13px] text-muted">{subtitle}</span>}
      </span>
      <Money
        value={tx.type === 'transfer' ? tx.amount : isIncome ? tx.amount : -tx.amount}
        currency={tx.currency}
        signed={isIncome}
        tone={tx.type === 'transfer' ? 'none' : isIncome ? 'positive' : 'none'}
        className="shrink-0 text-[15px] font-semibold"
      />
    </button>
  )
}
