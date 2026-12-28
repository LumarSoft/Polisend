import { OrganizacionesView } from '@/features/admin/components/organizaciones-view'
import { screenMetadata } from '@/features/admin/lib/screen-titles'

export const metadata = screenMetadata('/admin/organizaciones')

export default function AdminOrganizacionesPage() {
  return <OrganizacionesView />
}
