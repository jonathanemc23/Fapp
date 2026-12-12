import { useRegisterSW } from 'virtual:pwa-register/react'
import { RefreshCw } from 'lucide-react'
import { t } from '@/i18n'

/** Shows a banner when a new version of the app has been downloaded. */
export function UpdateBanner() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      if (!reg) return
      const check = () => reg.update().catch(() => {})
      // Check every hour while open, and each time the app comes back to the screen
      // (an installed iPhone app is often resumed rather than reopened).
      setInterval(check, 60 * 60 * 1000)
      document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check())
    },
  })
  if (!needRefresh) return null
  return (
    <div className="fixed inset-x-0 top-0 z-50 flex justify-center px-4 pt-[max(env(safe-area-inset-top),12px)]">
      <button
        type="button"
        onClick={() => updateServiceWorker(true)}
        className="flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-medium text-bg shadow-lg"
      >
        <RefreshCw className="size-4" />
        {t('common.updateAvailable')}
      </button>
    </div>
  )
}
