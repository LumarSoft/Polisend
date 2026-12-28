import { DashboardHome } from '@/features/admin/components/dashboard-home'
import { screenMetadata } from '@/features/admin/lib/screen-titles'

export const metadata = screenMetadata('/admin/metricas')

export default function AdminMetricsPage() {
  return <DashboardHome metrics />
}
