import { UsersView } from '@/features/admin/components/users-view'
import { screenMetadata } from '@/features/admin/lib/screen-titles'

export const metadata = screenMetadata('/admin/usuarios')

export default function AdminUsersPage() {
  return <UsersView />
}
