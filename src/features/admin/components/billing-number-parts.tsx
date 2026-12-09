'use client'

import { Group, Loader, Progress, Select, Text } from '@mantine/core'
import { toast } from 'sonner'
import { ApiError } from '@/lib/api-client'
import type { BillingNumber, PlanOffer } from '@/types/api/billing'
import { useAssignPlan } from '../hooks/use-billing'
import { tokens } from '../lib/tokens'
import { int } from './billing-ui'

/** A number's tokens of the month against its plan's, with what is left. */
export function ConsumptionBar({ row }: { row: BillingNumber }) {
  const percent = Math.min(100, row.percentUsed)
  const color = row.plan.trial ? 'green' : row.percentUsed >= 80 ? 'yellow' : 'violet'
  return (
    <div>
      <Progress value={percent} color={color} size="md" radius="xl" transitionDuration={500} />
      <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-3 text-[12px]">
        <Text span size="xs" c="dimmed">
          <Text span inherit fw={600} c="var(--mantine-color-text)" className="font-mono tabular-nums">
            {int(row.messagesUsed)}
          </Text>{' '}
          de <span className="font-mono tabular-nums">{tokens(row.includedMessages)}</span>
          {row.assistantMessagesUsed ? (
            <span data-help="consumo-asistente">
              {' '}
              · <span className="font-mono tabular-nums">{int(row.assistantMessagesUsed)}</span> del asistente
            </span>
          ) : null}
        </Text>
        <Text span size="xs" c="dimmed">
          quedan <span className="font-mono tabular-nums">{int(row.remainingMessages)}</span>
        </Text>
      </div>
    </div>
  )
}

interface PlanSelectProps {
  row: Pick<BillingNumber, 'id' | 'assignedPlan'>
  /** The catalog's active plans (`/admin/billing` → `plans`). */
  plans: PlanOffer[]
  /** An Owner changing a number of another principal of its network: that principal goes with the request. */
  principalId?: number
  /** "Plan asignado" before the select (cards); off where a column already names it. */
  showLabel?: boolean
  /**
   * Whether the list of plans opens in a portal (default). Off inside a popover: a list in a portal counts as a click
   * outside it and would close the popover before the plan is chosen.
   */
  withinPortal?: boolean
}

/**
 * The plan of a number for the running month (`PATCH /admin/billing/numbers/:id/plan`): SuperAdmin and Owner. The
 * caller shows it only for the running month and only to a role that may change it.
 */
export function PlanSelect({ row, plans, principalId, showLabel = true, withinPortal = true }: PlanSelectProps) {
  const assign = useAssignPlan()
  const paid = plans.filter(plan => !plan.isTrial)
  const current = row.assignedPlan?.trial ? '' : String(row.assignedPlan?.id ?? '')
  const id = `plan-${row.id}`
  const select = (
    <Group gap="xs" wrap="nowrap">
      {assign.isPending && <Loader size={12} />}
      <Select
        id={id}
        aria-label={showLabel ? undefined : 'Plan del número'}
        size="xs"
        w={220}
        maw="100%"
        value={current === '' ? null : current}
        placeholder={row.assignedPlan?.trial ? 'Prueba (primer mes)' : 'Elegí un plan'}
        data={paid.map(plan => ({ value: String(plan.id), label: `${plan.name} · ${tokens(plan.messages)}` }))}
        allowDeselect={false}
        disabled={assign.isPending}
        comboboxProps={{ withinPortal }}
        onChange={value => {
          const planId = Number(value)
          if (!planId) return
          assign.mutate(
            { numberId: row.id, planId, principalId },
            {
              onSuccess: () => toast.success('Plan asignado'),
              onError: error =>
                toast.error(
                  error instanceof ApiError && error.status < 500 ? error.message : 'No se pudo asignar el plan',
                ),
            },
          )
        }}
      />
    </Group>
  )
  if (!showLabel) return select
  return (
    <Group justify="space-between" gap="sm" wrap="nowrap">
      <Text component="label" htmlFor={id} size="xs" c="dimmed" tt="uppercase" fw={500} lts="0.06em">
        Plan asignado
      </Text>
      {select}
    </Group>
  )
}
