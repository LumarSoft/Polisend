import { SolicitudesView } from '@/features/admin/components/solicitudes-view'
import { screenMetadata } from '@/features/admin/lib/screen-titles'

export const metadata = screenMetadata('/admin/solicitudes')

export default function SolicitudesPage() {
  return <SolicitudesView />
}
