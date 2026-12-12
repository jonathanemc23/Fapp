import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { ChartPie, Ellipsis, House, List, Plus, Target } from 'lucide-react'
import { useOpenTransactionSheet } from '@/app/TransactionSheetProvider'
import { UpdateBanner } from './UpdateBanner'
import { cn } from '@/utils/cn'

const NAV = [
  { to: '/', label: 'Inicio', icon: House, end: true },
  { to: '/movimientos', label: 'Movimientos', icon: List },
  { to: '/presupuestos', label: 'Presupuestos', icon: Target },
  { to: '/estadisticas', label: 'Estadísticas', icon: ChartPie },
  { to: '/mas', label: 'Más', icon: Ellipsis },
]

export function AppShell() {
  const openSheet = useOpenTransactionSheet()
  const { pathname } = useLocation()
  const hideFab = pathname.startsWith('/mas/')

  return (
    <div className="mx-auto min-h-dvh max-w-3xl md:border-x md:border-border">
      <UpdateBanner />
      <main className="pb-[calc(env(safe-area-inset-bottom)+96px)]">
        <Outlet />
      </main>

      {!hideFab && (
        <button
          type="button"
          onClick={() => openSheet()}
          aria-label="Agregar movimiento"
          className="fixed right-[max(20px,calc(50%-384px+20px))] bottom-[calc(env(safe-area-inset-bottom)+76px)] z-30 grid size-14 place-items-center rounded-full bg-primary text-white shadow-lg shadow-primary/30 transition active:scale-95"
        >
          <Plus className="size-7" strokeWidth={2.25} />
        </button>
      )}

      <nav
        aria-label="Navegación principal"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl"
      >
        <ul className="mx-auto grid h-16 max-w-3xl grid-cols-5">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'flex h-full flex-col items-center justify-center gap-1 text-[10.5px] font-medium transition',
                    isActive ? 'text-primary' : 'text-faint',
                  )
                }
              >
                <Icon className="size-[22px]" strokeWidth={2} />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
