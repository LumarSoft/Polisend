import { NumerosView } from '@/features/admin/components/numeros-view'
import { screenMetadata } from '@/features/admin/lib/screen-titles'

export const metadata = screenMetadata('/admin/numeros')

export default function AdminNumerosPage() {
  return <NumerosView />
}
