import { FacturacionView } from '@/features/admin/components/facturacion-view'
import { screenMetadata } from '@/features/admin/lib/screen-titles'

export const metadata = screenMetadata('/admin/facturacion')

export default function FacturacionPage() {
  return <FacturacionView />
}
