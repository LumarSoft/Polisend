'use client'

import { useState } from 'react'
import { ShieldAlert } from 'lucide-react'
import { Button, Group, Skeleton, Text } from '@mantine/core'
import { useDashboard, useDashboardPulse, useZoneDashboard } from '../hooks/use-dashboard'
import { useActingPrincipal } from '../context/acting-principal-context'
import { SectionScopeFilter } from './section-scope-filter'
import { RequirePrincipal } from './require-principal'
import { useScopeFilterState } from '../hooks/use-scope-filter-state'
import { useTenantQueriesEnabled } from '../hooks/use-tenant-queries'
import { PlanLimitAlerts } from './plan-limit-alerts'
import { useRole } from '../hooks/use-role'
import { AskAssistantButton } from './assistant-launcher'
import { OverinsuranceModal } from './overinsurance-modal'
import { Crossfade, listState } from './crossfade'
import { MetricsMonthly } from './metrics-monthly'
import { MetricsPeriod } from './metrics-period'
import { MetricsRenewals } from './metrics-renewals'
import { MetricsToday, MetricsTodaySkeleton } from './metrics-today'
import { PageContainer, PageHeader, PanelState } from './panel-ui'

/** The screen before its numbers: the same parts in the same place, so nothing moves when they come in. */
function DashboardSkeleton({ amounts, period }: { amounts: boolean; period: boolean }) {
  return (
    <>
      <MetricsTodaySkeleton amounts={amounts} trends={period} />
      {period ? <MetricsPeriod isLoading isError={false} /> : null}
      <Skeleton h={300} radius="md" mt="xl" />
    </>
  )
}

/**
 * The office's numbers, from now backwards and then ahead: today, the last 30 days, what ends in the next months and
 * month by month (what was «Balance mensual» until 28/12/2026; SuperAdmin and Owner only). Its own screen, Métricas
 * (`metrics`), since Inicio became the assistant (8/12/2026); still Inicio, without the months, where there is none.
 */
export function DashboardHome({ metrics = false }: { metrics?: boolean }) {
  // Opens on the office line for a SuperAdmin; see useScopeFilterState.
  const [scope, setScope] = useScopeFilterState()
  const { isOwner, canManageOrg } = useRole()
  const acting = useActingPrincipal()
  // An Owner with a zone and «Todos»: the whole zone added up instead of one principal.
  const zoneId = isOwner && !acting.hasPrincipal && typeof acting.zone?.key === 'number' ? acting.zone.key : null
  const tenant = useTenantQueriesEnabled()
  const { data, isLoading, isError, refetch } = useDashboard(scope, tenant && zoneId === null)
  const pulse = useDashboardPulse(scope, tenant && zoneId === null)
  const zoneQuery = useZoneDashboard(zoneId)

  return (
    <PageContainer>
      <PageHeader
        title={metrics ? 'Métricas' : 'Hola de nuevo'}
        description={
          isOwner
            ? `Cómo está ${zoneId !== null ? 'toda la zona' : 'este principal'}: pólizas, renovaciones, solicitudes y siniestros. Solo cantidades.`
            : 'Cómo está la oficina hoy, qué pasó en los últimos 30 días y qué viene.'
        }
        actions={<SectionScopeFilter value={scope} onChange={setScope} allowZoneTotal={isOwner} />}
      >
        {!isOwner && (
          <AskAssistantButton
            question="Resumime lo más importante de hoy: pendientes, deuda vencida, pólizas que vencen y siniestros abiertos."
            label="Resumime el día"
            className="mt-3"
          />
        )}
      </PageHeader>

      {zoneId !== null ? (
        <ZoneTotal zoneId={zoneId} zoneName={acting.zone?.name ?? ''} query={zoneQuery} />
      ) : (
        <RequirePrincipal showFilter={false}>
          <PlanLimitAlerts />

          <Crossfade swapKey={listState({ isLoading, isError })} className="mt-6">
            {isLoading ? <DashboardSkeleton amounts={!isOwner} period /> : null}

            {isError ? (
              <PanelState
                kind="error"
                title="No pudimos cargar las métricas"
                hint="Revisá tu conexión e intentá de nuevo."
                onRetry={() => refetch()}
                className="mb-6"
              />
            ) : null}

            {data ? (
              <>
                <MetricsToday data={data} pulse={pulse.data} amounts={!isOwner} trends />
                <MetricsPeriod pulse={pulse.data} isLoading={pulse.isLoading} isError={pulse.isError} />
                <MetricsRenewals data={data} amounts={!isOwner} />
                {metrics && canManageOrg ? <MetricsMonthly scope={scope} enabled={tenant} /> : null}
              </>
            ) : null}
          </Crossfade>
        </RequirePrincipal>
      )}
    </PageContainer>
  )
}

/** The Owner's Inicio for a whole zone: the counts of every principal of it added up, no amount. */
function ZoneTotal({
  zoneId,
  zoneName,
  query,
}: {
  zoneId: number
  zoneName: string
  query: ReturnType<typeof useZoneDashboard>
}) {
  const { data, isLoading, isError, refetch } = query
  const [overinsuranceOpen, setOverinsuranceOpen] = useState(false)
  return (
    <Crossfade swapKey={listState({ isLoading, isError: isError || (!isLoading && !data) })} className="mt-6">
      {isLoading ? (
        <DashboardSkeleton amounts={false} period={false} />
      ) : isError || !data ? (
        <PanelState kind="error" title="No pudimos sumar la zona" onRetry={() => refetch()} />
      ) : (
        <>
          <Group justify="space-between" align="center" gap="sm" className="mb-6">
            <Text size="sm" c="dimmed">
              Toda la zona {zoneName} sumada: sus principales y sus productores independientes. Solo cantidades.
            </Text>
            <Button
              data-help="zona-sobreseguros"
              size="xs"
              variant="default"
              leftSection={<ShieldAlert className="size-3.5" />}
              onClick={() => setOverinsuranceOpen(true)}
            >
              Sobreseguros de la zona
            </Button>
          </Group>
          <OverinsuranceModal
            opened={overinsuranceOpen}
            onClose={() => setOverinsuranceOpen(false)}
            zoneId={zoneId}
            zoneName={zoneName}
          />
          <MetricsToday data={data} amounts={false} />
          <MetricsRenewals data={data} amounts={false} />
        </>
      )}
    </Crossfade>
  )
}
