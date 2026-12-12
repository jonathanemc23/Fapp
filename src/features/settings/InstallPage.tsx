import { Share, SquarePlus, Smartphone, WifiOff } from 'lucide-react'
import { PageHeader, Panel, Section } from '@/components/layout/PageHeader'
import { isStandalone } from '@/services/storage/persistence'

export function InstallPage() {
  const installed = isStandalone()
  return (
    <>
      <PageHeader title="Instalar en iPhone" back />
      {installed && (
        <Section className="px-5 pt-2">
          <p className="rounded-2xl bg-positive/10 px-4 py-3 text-sm font-medium text-positive">Fapp ya está instalada en este dispositivo.</p>
        </Section>
      )}
      <Section>
        <Panel className="p-4">
          <ol className="space-y-4 text-[15px]">
            <li className="flex gap-3">
              <span className="num grid size-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-white">1</span>
              <span>Abre esta página en <b>Safari</b> (no en Chrome ni en otra app).</span>
            </li>
            <li className="flex gap-3">
              <span className="num grid size-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-white">2</span>
              <span>
                Toca el botón <b>Compartir</b> <Share className="inline size-4 align-[-2px] text-primary" /> en la barra de Safari.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="num grid size-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-white">3</span>
              <span>
                Elige <b>Agregar a inicio</b> <SquarePlus className="inline size-4 align-[-2px]" /> y luego <b>Agregar</b>.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="num grid size-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-white">4</span>
              <span>Abre Fapp siempre desde el ícono de la pantalla de inicio.</span>
            </li>
          </ol>
        </Panel>
      </Section>
      <Section title="Importante">
        <div className="space-y-3 text-sm text-muted">
          <p className="flex gap-3">
            <Smartphone className="size-5 shrink-0 text-faint" />
            La app instalada tiene su propio almacenamiento, separado de Safari. Instálala antes de empezar a registrar datos.
          </p>
          <p className="flex gap-3">
            <WifiOff className="size-5 shrink-0 text-faint" />
            Después de abrirla una vez con internet, funciona sin conexión.
          </p>
          <p className="flex gap-3">
            <Share className="size-5 shrink-0 text-faint" />
            Si eliminas el ícono de la pantalla de inicio, iOS borra también sus datos. Exporta un respaldo antes.
          </p>
        </div>
      </Section>
    </>
  )
}
