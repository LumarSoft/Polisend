import { MejorasScreen } from '@/features/admin/components/mejoras-screen'
import { screenMetadata } from '@/features/admin/lib/screen-titles'

export const metadata = screenMetadata('/admin/mejoras')

export default function MejorasPage() {
  return <MejorasScreen />
}
