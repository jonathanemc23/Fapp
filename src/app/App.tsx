import { lazy, Suspense } from 'react'
import { RecurringPage } from '@/features/recurring/RecurringPage'
import { ReimbursementsPage } from '@/features/reimbursements/ReimbursementsPage'
import { HashRouter, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { SettingsProvider } from './SettingsProvider'
import { ToastProvider } from './ToastProvider'
import { TransactionSheetProvider } from './TransactionSheetProvider'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { TransactionsPage } from '@/features/transactions/TransactionsPage'
import { BudgetsPage } from '@/features/budgets/BudgetsPage'
import { MorePage } from '@/features/settings/MorePage'
import { AccountsPage } from '@/features/accounts/AccountsPage'
import { CategoriesPage } from '@/features/categories/CategoriesPage'
import { SettingsPage } from '@/features/settings/SettingsPage'
import { InstallPage } from '@/features/settings/InstallPage'

const StatsPage = lazy(() => import('@/features/reports/StatsPage').then((m) => ({ default: m.StatsPage })))

// Hash routes (#/movimientos) work on any static host, including GitHub Pages, without 404s on reload.
export function App() {
  return (
    <HashRouter>
      <SettingsProvider>
        <ToastProvider>
          <TransactionSheetProvider>
            <Routes>
              <Route element={<AppShell />}>
                <Route index element={<DashboardPage />} />
                <Route path="movimientos" element={<TransactionsPage />} />
                <Route path="presupuestos" element={<BudgetsPage />} />
                <Route path="estadisticas" element={<Suspense fallback={null}><StatsPage /></Suspense>} />
                <Route path="mas" element={<MorePage />} />
                <Route path="mas/cuentas" element={<AccountsPage />} />
                <Route path="mas/categorias" element={<CategoriesPage />} />
                <Route path="mas/ajustes" element={<SettingsPage />} />
                <Route path="mas/recurrentes" element={<RecurringPage />} />
                <Route path="mas/reembolsos" element={<ReimbursementsPage />} />
                <Route path="mas/instalar" element={<InstallPage />} />
                <Route path="*" element={<DashboardPage />} />
              </Route>
            </Routes>
          </TransactionSheetProvider>
        </ToastProvider>
      </SettingsProvider>
    </HashRouter>
  )
}
