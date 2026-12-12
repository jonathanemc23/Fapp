import { en, type MessageKey } from './en'
import { es } from './es'

export type Lang = 'en' | 'es'
export type { MessageKey }

const DICTS: Record<Lang, Record<MessageKey, string>> = { en, es }
const LOCALES: Record<Lang, string> = { en: 'en-US', es: 'es-CO' }

let current: Lang = 'en'

/** Called by SettingsProvider whenever the language setting changes. */
export function setLang(lang: Lang) {
  current = lang
  if (typeof document !== 'undefined') document.documentElement.setAttribute('lang', LOCALES[lang])
}
export function getLang(): Lang {
  return current
}
export function localeOf(lang: Lang = current): string {
  return LOCALES[lang]
}

/** Translates a key, replacing {placeholders}. */
export function t(key: MessageKey, vars?: Record<string, string | number>): string {
  let s = DICTS[current][key] ?? en[key] ?? key
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v))
  return s
}

/** True when `key` is a known message key (for optional translations such as built-in options). */
export function hasMessage(key: string): key is MessageKey {
  return key in en
}

export const LANG_LABELS: Record<Lang, string> = { en: 'English', es: 'Español' }
