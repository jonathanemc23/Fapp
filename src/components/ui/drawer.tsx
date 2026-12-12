import { Drawer as Vaul } from 'vaul'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/utils/cn'
import { t } from '@/i18n'

// Bottom sheet (shadcn/ui Drawer pattern over vaul): the iPhone-native way to show forms.
export function Sheet({
  open,
  onOpenChange,
  title,
  children,
  footer,
  className,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  children: ReactNode
  footer?: ReactNode
  className?: string
}) {
  return (
    <Vaul.Root open={open} onOpenChange={onOpenChange} repositionInputs={false}>
      <Vaul.Portal>
        <Vaul.Overlay className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px]" />
        <Vaul.Content
          aria-describedby={undefined}
          className={cn(
            'fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[94dvh] w-full max-w-lg flex-col rounded-t-3xl bg-bg outline-none',
            className,
          )}
        >
          <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-border" />
          <div className="flex items-center justify-between px-5 pt-3 pb-2">
            <Vaul.Title className="text-lg font-semibold tracking-tight">{title}</Vaul.Title>
            <Vaul.Close className="grid size-9 place-items-center rounded-full bg-surface-2 text-muted" aria-label={t('common.close')}>
              <X className="size-4.5" />
            </Vaul.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">{children}</div>
          {footer && <div className="border-t border-border bg-bg px-5 pt-3 pb-[max(env(safe-area-inset-bottom),16px)]">{footer}</div>}
        </Vaul.Content>
      </Vaul.Portal>
    </Vaul.Root>
  )
}
