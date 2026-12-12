import { createContext, Fragment, useContext, useEffect, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { DEFAULT_SETTINGS, settingsRepo } from '@/db/repositories'
import { setLang } from '@/i18n'
import type { SettingsMap } from '@/types/domain'

const SettingsContext = createContext<SettingsMap>(DEFAULT_SETTINGS)

export function SettingsProvider({ children }: { children: ReactNode }) {
  const settings = useLiveQuery(() => settingsRepo.getAll(), [])

  useEffect(() => {
    if (!settings) return
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = settings.theme === 'dark' || (settings.theme === 'system' && media.matches)
      const root = document.documentElement
      root.classList.toggle('dark', dark)
      root.dataset.accent = settings.accent
      document.querySelector('meta[name="theme-color"]:not([media])')?.remove()
      const meta = document.createElement('meta')
      meta.name = 'theme-color'
      meta.content = dark ? '#0b0f17' : '#f6f7f9'
      document.head.appendChild(meta)
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [settings])

  // Wait for stored settings so the first paint is already in the right language and theme.
  if (!settings) return null
  setLang(settings.language)

  return (
    <SettingsContext.Provider value={settings}>
      {/* Remount on language change so every translated string refreshes. */}
      <Fragment key={settings.language}>{children}</Fragment>
    </SettingsContext.Provider>
  )
}

export const useSettings = () => useContext(SettingsContext)
