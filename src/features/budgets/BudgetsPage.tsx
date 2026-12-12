import { Target } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { EmptyState } from '@/components/common/EmptyState'

export function BudgetsPage() {
  return (
    <>
      <PageHeader title="Presupuestos" />
      <EmptyState
        icon={Target}
        title="Disponible en la próxima versión"
        text="Podrás definir límites mensuales por categoría y ver cuánto llevas gastado. Esta sección llega en la Fase 2."
      />
    </>
  )
}
