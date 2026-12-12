import { useEffect } from 'react'
import { useToast } from '@/app/ToastProvider'
import { runDueRules } from '@/services/recurring/recurringService'
import { t } from '@/i18n'

/**
 * Records due recurring movements when the app opens and each time it comes back
 * to the screen (an installed iPhone app is often resumed, not reopened).
 */
export function useRecurringRunner() {
  const toast = useToast()
  useEffect(() => {
    let running = false
    const run = () => {
      if (running || document.visibilityState !== 'visible') return
      running = true
      runDueRules()
        .then((n) => n > 0 && toast(t('rec.ran', { n })))
        .catch(() => {})
        .finally(() => (running = false))
    }
    run()
    document.addEventListener('visibilitychange', run)
    return () => document.removeEventListener('visibilitychange', run)
  }, [toast])
}
