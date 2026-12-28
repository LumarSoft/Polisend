import { RejectionsView } from '@/features/admin/components/rejections-view'
import { screenMetadata } from '@/features/admin/lib/screen-titles'

export const metadata = screenMetadata('/admin/rechazos')

export default function RechazosPage() {
  return <RejectionsView />
}
