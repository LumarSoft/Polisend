import { StatusView } from '@/features/admin/components/status-view'
import { screenMetadata } from '@/features/admin/lib/screen-titles'

export const metadata = screenMetadata('/admin/status')

export default function StatusPage() {
  return <StatusView />
}
