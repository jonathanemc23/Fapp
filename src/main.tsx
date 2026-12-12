import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@/styles/globals.css'
import { App } from '@/app/App'
import { db } from '@/db/database'
import { requestPersistentStorage } from '@/services/storage/persistence'
import { setLang, t } from '@/i18n'

const root = createRoot(document.getElementById('root')!)

db.open()
  .then(() => {
    requestPersistentStorage()
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    )
  })
  .catch(() => {
    // No financial data in this message; just a clear way forward. The language setting is unreadable here, so both are shown.
    const box = document.createElement('div')
    box.style.cssText = 'font-family:system-ui;padding:48px 24px;text-align:center'
    for (const lang of ['en', 'es'] as const) {
      setLang(lang)
      const h = document.createElement('h1')
      h.style.fontSize = '20px'
      h.textContent = t('err.dbOpenTitle')
      const p = document.createElement('p')
      p.style.color = '#5b6678'
      p.textContent = t('err.dbOpenText')
      box.append(h, p)
    }
    document.getElementById('root')!.replaceChildren(box)
  })
