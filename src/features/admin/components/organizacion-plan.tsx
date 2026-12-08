'use client'

import { toast } from 'sonner'
import { Paper, Select, Text } from '@mantine/core'
import { ApiError } from '@/lib/api-client'
import type { OrganizationDetail } from '@/types/api/organizations'
import { usePlatformPlans } from '../hooks/use-billing'
import { useOrganizationMutations } from '../hooks/use-organizations'
import { int, usd } from './billing-ui'

/** «Automático» (a Mantine option needs a non-empty value; the API takes it as no plan). */
const AUTOMATIC = 'auto'

/**
 * OWNER: the plan the organization is on. It holds while the organization has
 * no number (the panel functions its users may use) and each of its new
 * numbers starts on it. Nothing is invoiced from it: billing is per number.
 */
export function OrganizacionPlan({ org }: { org: OrganizationDetail }) {
  const { data: catalog } = usePlatformPlans()
  const { setPlan } = useOrganizationMutations(org.id)

  // An API older than the organization's plan: nothing to choose yet.
  if (org.planId === undefined) return null

  const plans = (catalog?.plans ?? []).filter(p => p.isActive || p.id === org.planId)
  const hasNumbers = org.numbers.some(n => n.isActive)
  const automatic = org.planId == null && org.startingPlan ? ` (hoy: ${org.startingPlan.name})` : ''

  const choose = (value: string) => {
    const planId = value === '' ? null : Number(value)
    setPlan.mutate(
      { id: org.id, planId },
      {
        onSuccess: res =>
          toast.success(res.startingPlan ? `Plan de la organización: ${res.startingPlan.name}` : 'Plan actualizado'),
        onError: e => toast.error(e instanceof ApiError ? e.message : 'No se pudo guardar. Intentá de nuevo.'),
      },
    )
  }

  return (
    <section className="flex flex-col gap-2">
      <Text component="h2" fz={14} fw={600}>
        Plan
      </Text>
      <Paper withBorder radius="md" p="md">
        <Text size="sm" c="dimmed" mb="sm">
          {hasNumbers
            ? 'Es el plan con el que arranca cada número nuevo. Los números que ya tiene siguen con el suyo.'
            : 'Todavía no tiene números: con este plan sus usuarios ya usan las funciones que incluye, y con él arranca su primer número. No se factura nada hasta que conecte uno.'}
        </Text>
        <Select
          aria-label="Plan de la organización"
          value={org.planId == null ? AUTOMATIC : String(org.planId)}
          disabled={setPlan.isPending || !catalog}
          allowDeselect={false}
          onChange={value => value !== null && choose(value === AUTOMATIC ? '' : value)}
          data={[
            { value: AUTOMATIC, label: `Automático${automatic}` },
            ...plans.map(p => ({
              value: String(p.id),
              label: `${p.name} · ${int(p.messages)} tokens · ${usd(p.priceUsd)}`,
            })),
          ]}
          comboboxProps={{ width: 'max-content' }}
          maw="100%"
          w={360}
          classNames={{ input: 'tabular-nums' }}
        />
      </Paper>
    </section>
  )
}
