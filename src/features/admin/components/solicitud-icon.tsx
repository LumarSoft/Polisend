import { ThemeIcon } from '@mantine/core'
import { ClipboardList, Zap } from 'lucide-react'
import type { SolicitudKind } from '@/types/api/solicitudes'

/** What a solicitud is: quoted online, or left to the office. It travels from its row to its detail (`openShared`). */
export function SolicitudIcon({ kind, size = 30 }: Readonly<{ kind: SolicitudKind; size?: number }>) {
  const online = kind === 'cotizacion'
  const Icon = online ? Zap : ClipboardList
  return (
    <ThemeIcon variant="light" color={online ? 'blue' : 'violet'} size={size} radius="sm" data-shared="mark">
      <Icon style={{ width: size * 0.5, height: size * 0.5 }} />
    </ThemeIcon>
  )
}
