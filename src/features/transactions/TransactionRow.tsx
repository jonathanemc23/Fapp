import { ArrowLeftRight } from 'lucide-react'
import { IconBadge } from '@/components/common/icons'
import { Money } from '@/components/common/Money'
import type { Account, Category, Transaction } from '@/types/domain'
import { t } from '@/i18n'
import { categoryName } from '@/i18n/names'
import { attributeSummary } from '@/i18n/fields'

export function TransactionRow({
  tx,
  category,
  parent,
  account,
  toAccount,
  onClick,
}: {
  tx: Transaction
  category?: Category
  /** Main category when `category` is a subcategory. */
  parent?: Category
  account?: Account
  toAccount?: Account
  onClick?: () => void
}) {
  const isIncome = tx.type === 'income' || tx.type === 'refund'
  const catLabel = category ? (parent ? `${categoryName(parent)} › ${categoryName(category)}` : categoryName(category)) : null
  const title =
    tx.description || (tx.type === 'transfer' ? t('tx.transferTo', { name: toAccount?.name ?? t('tx.otherAccount') }) : (catLabel ?? t('chart.uncategorized')))
  const attrs = tx.type === 'transfer' ? '' : attributeSummary(tx.attributes, [...(parent?.fields ?? []), ...(category?.fields ?? [])])
  const subtitle = tx.type === 'transfer' ? account?.name : [tx.description ? catLabel : null, attrs, account?.name].filter(Boolean).join(' · ')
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
