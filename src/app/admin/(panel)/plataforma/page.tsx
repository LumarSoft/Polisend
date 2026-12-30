import { PlatformBillingView } from '@/features/admin/components/facturacion-view'
import { screenMetadata } from '@/features/admin/lib/screen-titles'

export const metadata = screenMetadata('/admin/plataforma')

export default function PlatformBillingPage() {
  return <PlatformBillingView />
}
