import { Target } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { EmptyState } from '@/components/common/EmptyState'
import { t } from '@/i18n'

export function BudgetsPage() {
  return (
    <>
      <PageHeader title={t('budgets.title')} />
      <EmptyState
        icon={Target}
        title={t('budgets.soonTitle')}
        text={t('budgets.soonText')}
      />
    </>
  )
}
