import { NovedadesView } from '@/features/admin/components/novedades-view'
import { screenMetadata } from '@/features/admin/lib/screen-titles'

export const metadata = screenMetadata('/admin/novedades')

export default function NovedadesPage() {
  return <NovedadesView />
}
