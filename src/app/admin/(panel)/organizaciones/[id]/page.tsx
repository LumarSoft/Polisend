import { notFound } from 'next/navigation'
import { OrganizacionDetalleView } from '@/features/admin/components/organizacion-detalle-view'
import { positiveInt } from '@/features/admin/lib/address-params'

export const metadata = { title: 'Organización' }

export default async function AdminOrganizacionDetallePage({ params }: { params: Promise<{ id: string }> }) {
  const id = positiveInt((await params).id)
  if (id === null) notFound()
  return <OrganizacionDetalleView orgId={id} />
}
