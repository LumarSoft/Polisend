import { OwnersZonesView } from '@/features/admin/components/owners-zones-view'
import { screenMetadata } from '@/features/admin/lib/screen-titles'

export const metadata = screenMetadata('/admin/owners')

export default function OwnersPage() {
  return <OwnersZonesView />
}
