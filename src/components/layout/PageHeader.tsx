import type { ReactNode } from 'react'
import { ChevronLeft } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { t } from '@/i18n'

export function PageHeader({ title, back, action, subtitle }: { title: string; back?: boolean; action?: ReactNode; subtitle?: string }) {
  const navigate = useNavigate()
  return (
    <header className="sticky top-0 z-10 bg-bg/85 px-5 pt-[max(env(safe-area-inset-top),12px)] backdrop-blur-xl">
      <div className="flex min-h-14 items-center gap-2 pb-2">
        {back && (
          <button type="button" onClick={() => navigate(-1)} aria-label={t('common.back')} className="-ml-2 grid size-10 place-items-center rounded-full text-primary">
            <ChevronLeft className="size-6" />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h1 className={back ? 'truncate text-lg font-semibold tracking-tight' : 'text-[28px] leading-tight font-bold tracking-tight'}>{title}</h1>
          {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
        </div>
        {action}
      </div>
    </header>
  )
}

export function Section({ title, action, children, className }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={className ?? 'px-5 pt-6'}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between">
          {title && <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl bg-surface ${className ?? ''}`}>{children}</div>
}
