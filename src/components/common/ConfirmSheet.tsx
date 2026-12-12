import { Sheet } from '@/components/ui/drawer'
import { Button } from '@/components/ui/button'

export function ConfirmSheet({
  open,
  onOpenChange,
  title,
  text,
  confirmLabel,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  title: string
  text: string
  confirmLabel: string
  onConfirm: () => void
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={title}>
      <p className="text-[15px] text-muted">{text}</p>
      <div className="mt-6 grid gap-2 pb-[env(safe-area-inset-bottom)]">
        <Button variant="danger" size="lg" className="bg-negative text-white hover:bg-negative" onClick={onConfirm}>
          {confirmLabel}
        </Button>
        <Button variant="secondary" size="lg" onClick={() => onOpenChange(false)}>
          Cancelar
        </Button>
      </div>
    </Sheet>
  )
}
