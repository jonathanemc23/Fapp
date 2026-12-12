import { db } from '../database'
import type { SettingsMap } from '@/types/domain'

export const DEFAULT_SETTINGS: SettingsMap = {
  primaryCurrency: 'COP',
  theme: 'system',
  accent: 'blue',
  language: 'en',
  lastExportAt: null,
}

export const settingsRepo = {
  async getAll(): Promise<SettingsMap> {
    const rows = await db.settings.toArray()
    const out: SettingsMap = { ...DEFAULT_SETTINGS }
    for (const r of rows) (out as unknown as Record<string, unknown>)[r.key] = r.value
    return out
  },
  set<K extends keyof SettingsMap>(key: K, value: SettingsMap[K]) {
    return db.settings.put({ key, value })
  },
}
