import { COLORS, ICONS, ICON_NAMES } from './icons'
import { cn } from '@/utils/cn'
import { t } from '@/i18n'

export function IconColorPicker({
  icon,
  color,
  onIcon,
  onColor,
}: {
  icon: string
  color: string
  onIcon: (v: string) => void
  onColor: (v: string) => void
}) {
  return (
    <div className="space-y-4">
      <div>
        <p className="mb-2 text-[13px] font-medium text-muted">{t('cat.color')}</p>
        <div className="flex flex-wrap gap-2.5">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={c}
              aria-pressed={c === color}
              onClick={() => onColor(c)}
              className={cn('size-8 rounded-full ring-offset-2 ring-offset-bg transition', c === color && 'ring-2')}
              style={{ backgroundColor: c, ['--tw-ring-color' as string]: c }}
            />
          ))}
        </div>
      </div>
      <div>
        <p className="mb-2 text-[13px] font-medium text-muted">{t('cat.icon')}</p>
        <div className="grid grid-cols-7 gap-2">
          {ICON_NAMES.map((name) => {
            const Icon = ICONS[name]
            const active = name === icon
            return (
              <button
                key={name}
                type="button"
                aria-label={name}
                aria-pressed={active}
                onClick={() => onIcon(name)}
                className={cn('grid aspect-square place-items-center rounded-xl transition', active ? 'text-white' : 'bg-surface text-muted')}
                style={active ? { backgroundColor: color } : undefined}
              >
                <Icon className="size-5" />
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
