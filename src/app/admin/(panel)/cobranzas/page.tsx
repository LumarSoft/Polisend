import { CobranzasView } from '@/features/admin/components/cobranzas-view'
import { screenMetadata } from '@/features/admin/lib/screen-titles'

export const metadata = screenMetadata('/admin/cobranzas')

export default function CobranzasPage() {
  return <CobranzasView />
}
