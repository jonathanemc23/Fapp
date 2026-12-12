import { Drawer as Vaul } from 'vaul'
import { useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { t } from '@/i18n'
import { dismissKeyboard, useKeyboardInset } from '@/hooks/useKeyboardInset'
import { cn } from '@/utils/cn'

/**
 * Bottom sheet (shadcn/ui Drawer pattern over vaul), the iPhone-native way to show forms.
 * - Only the grab handle drags the sheet closed, so scrolling the form never dismisses it.
 * - Scrolling or tapping empty space hides the keyboard instead.
 * - The sheet rises above the keyboard so the footer (Save) stays visible.
 */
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
  const keyboard = useKeyboardInset(open)
  const touchY = useRef(0)
  return (
    <Vaul.Root open={open} onOpenChange={onOpenChange} handleOnly repositionInputs={false}>
      <Vaul.Portal>
        <Vaul.Overlay className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px]" />
        <Vaul.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => e.preventDefault()}
          className={cn('fixed inset-x-0 z-50 mx-auto flex w-full max-w-lg flex-col rounded-t-3xl bg-bg outline-none', className)}
          style={{
            bottom: keyboard,
            maxHeight: keyboard ? `calc(100dvh - ${keyboard}px - max(env(safe-area-inset-top), 12px))` : '94dvh',
            transition: 'bottom 160ms ease-out',
          }}
        >
          <Vaul.Handle className="!mt-2.5 !h-1.5 !w-10 shrink-0 !bg-border" aria-label={t('common.close')} />
          <div className="flex items-center justify-between px-5 pt-3 pb-2" onClick={dismissKeyboard}>
            <Vaul.Title className="text-lg font-semibold tracking-tight">{title}</Vaul.Title>
            <Vaul.Close className="grid size-9 place-items-center rounded-full bg-surface-2 text-muted" aria-label={t('common.close')}>
              <X className="size-4.5" />
            </Vaul.Close>
          </div>
          <div
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4"
            onTouchStart={(e) => (touchY.current = e.touches[0].clientY)}
            onTouchMove={(e) => {
              if (Math.abs(e.touches[0].clientY - touchY.current) > 12) dismissKeyboard()
            }}
            onClick={(e) => {
              const tag = (e.target as HTMLElement).tagName
              if (tag === 'DIV' || tag === 'P' || tag === 'SPAN') dismissKeyboard()
            }}
          >
            {children}
          </div>
          {footer && (
            <div className={cn('border-t border-border bg-bg px-5 pt-3', keyboard ? 'pb-3' : 'pb-[max(env(safe-area-inset-bottom),16px)]')}>{footer}</div>
          )}
        </Vaul.Content>
      </Vaul.Portal>
    </Vaul.Root>
  )
}
