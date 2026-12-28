import { NetworkView } from '@/features/admin/components/network-view'
import { screenMetadata } from '@/features/admin/lib/screen-titles'

export const metadata = screenMetadata('/admin/red')

export default function NetworkPage() {
  return <NetworkView />
}
