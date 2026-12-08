import { Badge } from '@mantine/core'
import type { SolicitudStatus } from '@/types/api/solicitudes'
import { STATUS_COLOR, STATUS_LABELS } from '../lib/solicitudes-ui'

export function StatusPill({ status, className }: Readonly<{ status: SolicitudStatus; className?: string }>) {
  return (
    <Badge variant="light" color={STATUS_COLOR[status]} size="sm" radius="sm" className={className}>
      {STATUS_LABELS[status]}
    </Badge>
  )
}
