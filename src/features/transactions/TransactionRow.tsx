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
  const attrs = tx.type === 'transfer' ? '' : attributeSummary(tx.attributes, [...(parent?.fields ?? []), ...(category?.fields ?? [])])
  // Big line: the subcategory (or main category). Small line: the comment and extra fields.
  const title =
    tx.type === 'transfer'
      ? t('tx.transferTo', { name: toAccount?.name ?? t('tx.otherAccount') })
      : category
        ? categoryName(category)
        : t('chart.uncategorized')
  // Comment and extra details get their own small lines so neither is cut off by the other.
  const subtitle = tx.description || (attrs ? '' : parent ? categoryName(parent) : '')
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 py-3 pr-4 pl-0 text-left transition active:bg-surface-2">
      <span
        className="ml-1.5 h-10 w-1 shrink-0 rounded-full"
        style={{ backgroundColor: account?.color ?? '#94a3b8' }}
        title={account?.name}
        aria-label={account ? t('tx.accountLabel', { name: account.name }) : undefined}
        role="img"
      />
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
        {attrs && <span className="block truncate text-[12px] text-faint">{attrs}</span>}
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
