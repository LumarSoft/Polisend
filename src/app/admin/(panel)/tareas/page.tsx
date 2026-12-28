import { TasksView } from '@/features/admin/components/tasks-view'
import { screenMetadata } from '@/features/admin/lib/screen-titles'

export const metadata = screenMetadata('/admin/tareas')

export default function TareasPage() {
  return <TasksView />
}
