import { useMemo } from 'react'
import { usePeople, useReceivables } from '@/hooks/useData'
import type { Transaction } from '@/types/domain'
import { t } from '@/i18n'

/** Labels for the activity list: "Reimbursement from Ana" and "Shared with Ana, Luis". */
export function useSharingLabels() {
  const people = usePeople()
  const receivables = useReceivables()
  return useMemo(() => {
    const name = new Map((people ?? []).map((p) => [p.id, p.name]))
    const byId = new Map((receivables ?? []).map((r) => [r.id, r]))
    const byTx = new Map<string, string[]>()
    for (const r of receivables ?? []) byTx.set(r.transactionId, [...(byTx.get(r.transactionId) ?? []), name.get(r.personId) ?? '—'])
    return {
      title: (tx: Transaction) =>
        tx.type === 'reimbursement' ? t('tx.reimbursementFrom', { name: name.get(byId.get(tx.receivableId ?? '')?.personId ?? '') ?? '—' }) : undefined,
      shared: (tx: Transaction) => {
        const names = byTx.get(tx.id)
        return names?.length ? t('split.with', { names: names.join(', ') }) : undefined
      },
    }
  }, [people, receivables])
}
