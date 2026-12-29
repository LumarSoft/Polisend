import { SupportDeskView } from '@/features/admin/components/support-desk-view'
import { screenMetadata } from '@/features/admin/lib/screen-titles'

export const metadata = screenMetadata('/admin/soporte')

export default function SupportPage() {
  return <SupportDeskView />
}
