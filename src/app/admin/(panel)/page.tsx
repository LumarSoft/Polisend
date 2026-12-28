import { AssistantHome } from '@/features/admin/components/assistant-home'
import { screenMetadata } from '@/features/admin/lib/screen-titles'

export const metadata = screenMetadata('/admin')

export default function AdminHomePage() {
  return <AssistantHome />
}
