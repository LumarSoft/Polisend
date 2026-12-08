'use client'

import { TriangleAlert } from 'lucide-react'
import { Group, Text } from '@mantine/core'
import { useTriunfoStatus } from '../hooks/use-triunfo-status'
import { formatDayTime } from '../lib/triunfo-errors'

/**
 * Warns the whole office while Triunfo refuses the organization's credentials:
 * on 30/10/2026 that lasted a day without anyone in the panel knowing.
 */
export function TriunfoStatusBanner({ enabled }: { enabled: boolean }) {
  const { data } = useTriunfoStatus(enabled)
  if (!data?.failingSince) return null

  return (
    <Group
      role="alert"
      gap="sm"
      wrap="nowrap"
      align="flex-start"
      px="md"
      py="sm"
      bg="var(--mantine-color-red-light)"
      c="var(--mantine-color-red-light-color)"
      className="border-b border-line-2"
    >
      <TriangleAlert className="mt-0.5 size-4 shrink-0" />
      <Text size="sm" c="inherit">
        <Text span fw={600} inherit>
          Triunfo rechaza las credenciales desde el{' '}
          <span className="font-mono tabular-nums">{formatDayTime(data.failingSince)}</span>
        </Text>
        {data.failureMessage ? ` («${data.failureMessage}»)` : ''}. Mientras tanto no se pueden traer pólizas ni
        documentos, no se puede cotizar y la cartera no se actualiza. Si cambiaron la contraseña de TriunfoNet, pasásela
        al soporte de Polisend para cargarla.
      </Text>
    </Group>
  )
}
