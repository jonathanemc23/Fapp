import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@/styles/globals.css'
import { App } from '@/app/App'
import { db } from '@/db/database'
import { requestPersistentStorage } from '@/services/storage/persistence'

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
    // No financial data in this message; just a clear way forward.
    document.getElementById('root')!.innerHTML =
      '<div style="font-family:system-ui;padding:48px 24px;text-align:center"><h1 style="font-size:20px">No se pudo abrir la base de datos</h1><p style="color:#5b6678">Cierra y vuelve a abrir la app. Si usas navegación privada, desactívala: Fapp necesita almacenamiento local.</p></div>'
  })
