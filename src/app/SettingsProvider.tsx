import { createContext, useContext, useEffect, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { DEFAULT_SETTINGS, settingsRepo } from '@/db/repositories'
import type { SettingsMap } from '@/types/domain'

const SettingsContext = createContext<SettingsMap>(DEFAULT_SETTINGS)

export function SettingsProvider({ children }: { children: ReactNode }) {
  const settings = useLiveQuery(() => settingsRepo.getAll(), []) ?? DEFAULT_SETTINGS

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = settings.theme === 'dark' || (settings.theme === 'system' && media.matches)
      document.documentElement.classList.toggle('dark', dark)
      document.querySelector('meta[name="theme-color"]:not([media])')?.remove()
      const meta = document.createElement('meta')
      meta.name = 'theme-color'
      meta.content = dark ? '#0b0f17' : '#f6f7f9'
      document.head.appendChild(meta)
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [settings.theme])

  return <SettingsContext.Provider value={settings}>{children}</SettingsContext.Provider>
}

export const useSettings = () => useContext(SettingsContext)
