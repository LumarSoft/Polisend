'use client'

import { Badge, Group, Paper, Skeleton, Text } from '@mantine/core'
import { useOrganizationTriunfoErrors } from '../hooks/use-organization-triunfo'
import { PanelState } from './panel-ui'
import { formatDayTime, TRIUNFO_ERROR_KIND_LABELS, triunfoOperationLabel } from '../lib/triunfo-errors'

/**
 * OWNER: how the organization's calls to Triunfo are failing, one row per
 * distinct failure. A new row is often a change on Triunfo's side (a header
 * it starts requiring, a field it renames).
 */
export function OrganizacionTriunfoErrores({ orgId }: { orgId: number }) {
  const { data: errors, isLoading, isError } = useOrganizationTriunfoErrors(orgId)

  return (
    <section className="flex flex-col gap-3">
      <Text component="h2" fz={14} fw={600}>
        Errores de Triunfo
      </Text>
      <Paper withBorder radius="md" className="overflow-hidden">
        {isLoading ? (
          <Skeleton h={80} radius="md" m="md" w="auto" />
        ) : isError ? (
          <PanelState kind="error" title="No se pudieron cargar los errores." bare />
        ) : !errors?.length ? (
          <PanelState kind="empty" title="Ninguna llamada a Triunfo falló todavía." bare />
        ) : (
          <ul className="divide-y divide-line-2">
            {errors.map(error => (
              <li key={error.id} className="flex flex-col gap-1.5 px-4 py-3">
                <Group gap={8} wrap="wrap">
                  <Badge
                    variant="light"
                    size="sm"
                    radius="sm"
                    color={error.kind === 'CREDENTIALS_REJECTED' ? 'red' : 'yellow'}
                  >
                    {TRIUNFO_ERROR_KIND_LABELS[error.kind]}
                    {error.httpStatus != null ? ` ${error.httpStatus}` : ''}
                  </Badge>
                  <Text size="xs">{triunfoOperationLabel(error.operation)}</Text>
                  <Text size="xs" c="dimmed" ml="auto" className="font-mono tabular-nums">
                    {error.occurrences} {error.occurrences === 1 ? 'vez' : 'veces'} · primera{' '}
                    {formatDayTime(error.firstSeenAt)} · última {formatDayTime(error.lastSeenAt)}
                  </Text>
                </Group>
                <Text size="sm" className="break-words">
                  {error.message}
                </Text>
                {error.sample && (
                  <details className="text-[12px] text-muted-foreground">
                    <summary className="cursor-pointer select-none">Detalle</summary>
                    <pre className="mt-1 max-h-48 overflow-auto rounded-md bg-secondary/60 p-2 font-mono text-[11px] break-all whitespace-pre-wrap">
                      {error.sample}
                    </pre>
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
      </Paper>
    </section>
  )
}
