import { MyAccountView } from '@/features/admin/components/my-account-view'
import { screenMetadata } from '@/features/admin/lib/screen-titles'

export const metadata = screenMetadata('/admin/cuenta')

export default function MyAccountPage() {
  return <MyAccountView />
}
