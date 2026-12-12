import { t, type MessageKey } from '@/i18n'

/** Error whose message is a translation key, safe to show to the user. Never contains financial data. */
export class AppError extends Error {
  readonly key: MessageKey
  constructor(key: MessageKey) {
    super(key)
    this.name = 'AppError'
    this.key = key
  }
}

/** Turns storage/Dexie failures into a clear message in the current language. */
export function toUserMessage(err: unknown): string {
  if (err instanceof AppError) return t(err.key)
  const name = (err as { name?: string })?.name
  const inner = (err as { inner?: { name?: string } })?.inner?.name
  if (name === 'QuotaExceededError' || inner === 'QuotaExceededError') return t('err.quota')
  if (name === 'ConstraintError' || inner === 'ConstraintError') return t('err.constraint')
  if (name === 'DatabaseClosedError' || name === 'OpenFailedError' || name === 'InvalidStateError') return t('err.dbClosed')
  return t('err.generic')
}
