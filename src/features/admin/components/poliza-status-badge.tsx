import type { LucideIcon } from 'lucide-react'
import { AlertTriangle, Ban, CalendarClock, ShieldAlert, ShieldCheck } from 'lucide-react'
import { Badge } from '@mantine/core'
import type { PanelColor } from './panel-ui'
import type { PolizaEstado, PolizaStatus } from '../lib/asegurados-ui'

const LOOK: Record<PolizaEstado, { color: PanelColor; icon: LucideIcon }> = {
  anulada: { color: 'gray', icon: Ban },
  proxima: { color: 'blue', icon: CalendarClock },
  vencida: { color: 'red', icon: ShieldAlert },
  expiring: { color: 'yellow', icon: AlertTriangle },
  vigente: { color: 'green', icon: ShieldCheck },
}

export function PolizaStatusBadge({ status }: { status: PolizaStatus }) {
  const { color, icon: Icon } = LOOK[status.estado]
  return (
    <Badge variant="light" color={color} size="sm" radius="sm" leftSection={<Icon className="size-3" />}>
      {status.label}
    </Badge>
  )
}
