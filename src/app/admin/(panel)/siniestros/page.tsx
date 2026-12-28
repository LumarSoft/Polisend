import { SiniestrosView } from '@/features/admin/components/siniestros-view'
import { screenMetadata } from '@/features/admin/lib/screen-titles'

export const metadata = screenMetadata('/admin/siniestros')

export default function SiniestrosPage() {
  return <SiniestrosView />
}
