/** Error with a message safe to show to the user (Spanish). Never contains financial data. */
export class AppError extends Error {
  readonly code: string
  constructor(message: string, code = 'app_error') {
    super(message)
    this.code = code
    this.name = 'AppError'
  }
}

/** Turns storage/Dexie failures into clear Spanish messages. */
export function toUserMessage(err: unknown): string {
  if (err instanceof AppError) return err.message
  const name = (err as { name?: string; inner?: { name?: string } })?.name
  const inner = (err as { inner?: { name?: string } })?.inner?.name
  if (name === 'QuotaExceededError' || inner === 'QuotaExceededError')
    return 'El almacenamiento del dispositivo está lleno. Libera espacio y vuelve a intentarlo.'
  if (name === 'ConstraintError' || inner === 'ConstraintError')
    return 'Ese registro ya existe.'
  if (name === 'DatabaseClosedError' || name === 'OpenFailedError' || name === 'InvalidStateError')
    return 'No se pudo abrir la base de datos local. Cierra y vuelve a abrir la app.'
  return 'No se pudo guardar el cambio. Tus datos anteriores siguen intactos.'
}
