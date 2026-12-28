import { NetworkUsageView } from '@/features/admin/components/network-usage-view'
import { screenMetadata } from '@/features/admin/lib/screen-titles'

export const metadata = screenMetadata('/admin/red/consumo')

export default function NetworkUsagePage() {
  return <NetworkUsageView />
}
