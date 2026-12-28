import { SettingsView } from '@/features/admin/components/settings-view'
import { screenMetadata } from '@/features/admin/lib/screen-titles'

export const metadata = screenMetadata('/admin/configuracion')

export default function AdminSettingsPage() {
  return <SettingsView />
}
