'use client'

import { useState } from 'react'
import { Lock, ToggleRight } from 'lucide-react'
import { toast } from 'sonner'
import { Group, Paper, Switch, Table, Text } from '@mantine/core'
import { ApiError } from '@/lib/api-client'
import type { CatalogPlan, FeatureRoleName, PlanFeatureInfo } from '@/types/api/billing'
import { useFeatureRoles, usePlatformPlans, usePlanActions, useUpdateFeatureRoles } from '../hooks/use-billing'
import { useRole } from '../hooks/use-role'
import { ROLES } from '../lib/roles'
import { PageContainer, PageHeader, PanelState } from './panel-ui'

/** The roles a function can be turned off for, next to the plans. */
const ROLE_COLUMNS: Array<{ role: FeatureRoleName; label: string }> = [
  { role: ROLES.admin, label: 'Admin' },
  { role: ROLES.superAdmin, label: 'SuperAdmin' },
]

function failed(error: unknown) {
  toast.error(error instanceof ApiError && error.status < 500 ? error.message : 'No se pudo cambiar la función')
}

/** What each plan includes besides its messages: the owner turns each function on or off per plan and per role. */
function PlanFeaturesTable({ features, plans }: { features: PlanFeatureInfo[]; plans: CatalogPlan[] }) {
  const { updatePlan } = usePlanActions()
  const { data: rolesData } = useFeatureRoles()
  const updateRoles = useUpdateFeatureRoles()
  const [pending, setPending] = useState<string | null>(null)

  const flipRole = (feature: PlanFeatureInfo, role: FeatureRoleName, on: boolean) => {
    setPending(`${role}:${feature.key}`)
    updateRoles.mutate(
      { key: feature.key, data: { [role]: on } },
      {
        onSuccess: () =>
          toast.success(
            `${feature.label}: ${on ? 'habilitada' : 'deshabilitada'} para los ${role === ROLES.admin ? 'Admin' : 'SuperAdmin'}`,
          ),
        onError: failed,
        onSettled: () => setPending(null),
      },
    )
  }

  const flip = (plan: CatalogPlan, feature: PlanFeatureInfo, on: boolean) => {
    setPending(`${plan.id}:${feature.key}`)
    updatePlan.mutate(
      { id: plan.id, data: { features: { [feature.key]: on } } },
      {
        onSuccess: () =>
          toast.success(
            on
              ? `${feature.label}: ahora en el plan ${plan.name}`
              : `${feature.label}: ya no está en el plan ${plan.name}`,
          ),
        onError: failed,
        onSettled: () => setPending(null),
      },
    )
  }

  return (
    <Paper withBorder radius="md" className="overflow-hidden">
      <Table.ScrollContainer minWidth={640}>
        <Table fz={13} verticalSpacing={8} highlightOnHover>
          <Table.Thead className="bg-secondary/40">
            <Table.Tr className="text-[11px] tracking-wide whitespace-nowrap text-muted-foreground uppercase [&>th]:font-medium">
              <Table.Th pl="md">Función</Table.Th>
              {plans.map(plan => (
                <Table.Th key={plan.id} ta="center" className={plan.isActive ? undefined : 'opacity-60'}>
                  {plan.name}
                </Table.Th>
              ))}
              {ROLE_COLUMNS.map((column, index) => (
                <Table.Th
                  key={column.role}
                  ta="center"
                  pr={index === ROLE_COLUMNS.length - 1 ? 'md' : undefined}
                  className={index === 0 ? 'border-l border-line-2' : undefined}
                >
                  {column.label}
                </Table.Th>
              ))}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {features.map(feature => (
              <Table.Tr key={feature.key}>
                <Table.Td pl="md" miw={220}>
                  <Text size="sm" fw={500}>
                    {feature.label}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {feature.description}
                  </Text>
                </Table.Td>
                {plans.map(plan => {
                  const on = plan.features?.[feature.key] ?? true
                  const busy = pending === `${plan.id}:${feature.key}`
                  return (
                    <Table.Td key={plan.id} className={plan.isActive ? undefined : 'opacity-60'}>
                      <Group justify="center">
                        <Switch
                          size="sm"
                          checked={on}
                          aria-label={`${feature.label} en el plan ${plan.name}`}
                          disabled={busy}
                          className={busy ? 'cursor-wait' : undefined}
                          onChange={event => flip(plan, feature, event.currentTarget.checked)}
                        />
                      </Group>
                    </Table.Td>
                  )
                })}
                {ROLE_COLUMNS.map((column, index) => {
                  const busy = pending === `${column.role}:${feature.key}` || !rolesData
                  return (
                    <Table.Td
                      key={column.role}
                      pr={index === ROLE_COLUMNS.length - 1 ? 'md' : undefined}
                      className={index === 0 ? 'border-l border-line-2' : undefined}
                    >
                      <Group justify="center">
                        <Switch
                          size="sm"
                          checked={rolesData?.roles[feature.key]?.[column.role] ?? true}
                          aria-label={`${feature.label} para ${column.label}`}
                          disabled={busy}
                          className={busy ? 'cursor-wait' : undefined}
                          onChange={event => flipRole(feature, column.role, event.currentTarget.checked)}
                        />
                      </Group>
                    </Table.Td>
                  )
                })}
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    </Paper>
  )
}

/** "Funciones por plan": the owner's switches of what each plan, and each role, can use. */
export function PlanFeaturesView() {
  const { isDeveloper, isLoading: roleLoading } = useRole()
  const { data, isLoading, isError } = usePlatformPlans(isDeveloper)
  const plans = data?.plans ?? []
  const features = data?.features ?? []

  if (!roleLoading && !isDeveloper) {
    return (
      <PageContainer>
        <PanelState kind="empty" icon={Lock} title="Acceso restringido." />
      </PageContainer>
    )
  }

  return (
    <PageContainer>
      <PageHeader
        title="Funciones por plan"
        icon={ToggleRight}
        description="Qué incluye cada plan además de los tokens. Una organización puede usar una función si el plan de alguno de sus números la incluye; si no, el panel la muestra bloqueada y dice desde qué plan está. Las columnas de roles la apagan para todos los Admin o SuperAdmin, aunque su plan la incluya. Una función nueva arranca apagada en todos los planes."
      />

      {isError && <PanelState kind="error" title="No se pudieron cargar los planes." />}
      {(roleLoading || isLoading) && <PanelState kind="loading" skeleton="rows" />}
      {!isLoading && !isError && plans.length === 0 && (
        <PanelState kind="empty" title="Todavía no hay planes. Se crean en Facturación → Planes." />
      )}
      {features.length > 0 && plans.length > 0 && <PlanFeaturesTable features={features} plans={plans} />}
    </PageContainer>
  )
}
