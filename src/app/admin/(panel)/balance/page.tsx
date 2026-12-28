import { BalanceView } from '@/features/admin/components/balance-view'
import { screenMetadata } from '@/features/admin/lib/screen-titles'

export const metadata = screenMetadata('/admin/balance')

export default function BalancePage() {
  return <BalanceView />
}
