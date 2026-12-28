import { PlanFeaturesView } from '@/features/admin/components/plan-features-view'
import { screenMetadata } from '@/features/admin/lib/screen-titles'

export const metadata = screenMetadata('/admin/funciones')

export default function FuncionesPage() {
  return <PlanFeaturesView />
}
