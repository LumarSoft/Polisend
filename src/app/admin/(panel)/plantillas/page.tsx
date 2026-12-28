import { TemplatesView } from '@/features/admin/components/templates-view'
import { screenMetadata } from '@/features/admin/lib/screen-titles'

export const metadata = screenMetadata('/admin/plantillas')

export default function PlantillasPage() {
  return <TemplatesView />
}
