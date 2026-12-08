'use client'

import { PauseCircle } from 'lucide-react'
import { toast } from 'sonner'
import { Alert, Button, Group, Text } from '@mantine/core'
import { ApiError } from '@/lib/api-client'
import type { BillingNumber } from '@/types/api/billing'
import { useResolveLimit } from '../hooks/use-billing'
import { resumeDay } from '../lib/plan-limit'
import { numberLabel } from '../lib/number-label'

const int = (n: number) => n.toLocaleString('es-AR')

/**
 * A number whose assistant paused at its plan's limit: continue on the next plan (it answers again) or keep it
 * paused until next month. Shown in Inicio and in its Facturación card.
 */
export function PlanLimitActions({ row, showNumber = false }: { row: BillingNumber; showNumber?: boolean }) {
  const resolve = useResolveLimit()
  if (!row.limit?.paused) return null
  const limit = row.limit

  const choose = (choice: 'continue' | 'pause') =>
    resolve.mutate(
      { numberId: row.id, choice },
      {
        onSuccess: () =>
          toast.success(
            choice === 'continue'
              ? 'Listo: el asistente vuelve a responder'
              : `Queda en pausa hasta el ${resumeDay(row)}`,
          ),
        onError: error =>
          toast.error(error instanceof ApiError ? error.message : 'No se pudo guardar la elección', {
            id: `limit-${row.id}`,
          }),
      },
    )

  return (
    <Alert
      variant="light"
      color="yellow"
      radius="md"
      icon={<PauseCircle className="size-4" />}
      title={
        <Text fz={13.5} fw={600} c="var(--mantine-color-text)">
          {showNumber ? `El asistente del ${numberLabel(row)} está en pausa` : 'El asistente está en pausa'}
        </Text>
      }
    >
      <Text size="xs" c="dimmed" lh={1.6}>
        Llegó a los <span className="font-mono tabular-nums">{int(row.includedMessages)}</span> tokens de su plan{' '}
        {row.plan.name} este mes. Los mensajes se siguen guardando y podés contestar desde Whatsapp.{' '}
        {limit.confirmed
          ? `Vuelve a responder solo el ${resumeDay(row)}.`
          : '¿Querés pasarlo al plan siguiente o dejarlo en pausa hasta el mes que viene?'}
      </Text>
      <Group gap="xs" mt="sm">
        {row.nextPlan && (
          <Button
            size="xs"
            disabled={resolve.isPending}
            loading={resolve.isPending && resolve.variables?.choice === 'continue'}
            onClick={() => choose('continue')}
          >
            Pasar a {row.nextPlan.name} · {int(row.nextPlan.messages)} tokens por mes
          </Button>
        )}
        {!limit.confirmed && (
          <Button
            size="xs"
            variant="default"
            disabled={resolve.isPending}
            loading={resolve.isPending && resolve.variables?.choice === 'pause'}
            onClick={() => choose('pause')}
          >
            Dejarlo en pausa hasta el {resumeDay(row)}
          </Button>
        )}
      </Group>
    </Alert>
  )
}
