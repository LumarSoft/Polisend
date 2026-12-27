'use client'

import dynamic from 'next/dynamic'
import { useState } from 'react'
import { Bot, FileText, ShieldAlert, Users, Wallet, type LucideIcon } from 'lucide-react'
import { Button, Group, SimpleGrid, Skeleton, Stack, Text } from '@mantine/core'
import { formatCurrency } from '@/features/admin/lib/asegurados-ui'
import { useDashboard, useZoneDashboard } from '../hooks/use-dashboard'
import { useActingPrincipal } from '../context/acting-principal-context'
import { SectionScopeFilter } from './section-scope-filter'
import { RequirePrincipal } from './require-principal'
import { useScopeFilterState } from '../hooks/use-scope-filter-state'
import { useTenantQueriesEnabled } from '../hooks/use-tenant-queries'
import type { DashboardData } from '@/types/api/dashboard'
import { PlanLimitAlerts } from './plan-limit-alerts'
import { useRole } from '../hooks/use-role'
import { AskAssistantButton } from './assistant-launcher'
import { OverinsuranceModal } from './overinsurance-modal'
import { Crossfade, listState } from './crossfade'
import { PageContainer, PageHeader, PanelState, StatStrip, type PanelColor, type Stat } from './panel-ui'

// Recharts is heavy and never needed on first paint — load it lazily.
const DashboardCharts = dynamic(() => import('./dashboard-charts').then(m => m.DashboardCharts), {
  ssr: false,
  loading: () => <ChartsSkeleton />,
})

type KpiTone = 'ember' | 'emerald' | 'red' | 'amber'

/** Each tone as a Mantine color: `violet` is the panel's accent (ember), see PanelMantineProvider. */
const TONE_COLORS: Record<KpiTone, PanelColor> = { ember: 'violet', emerald: 'green', red: 'red', amber: 'yellow' }

interface Kpi {
  key: string
  label: string
  value: string
  hint: string
  icon: LucideIcon
  tone: KpiTone
  /** What the assistant is asked from the card's corner. */
  ask?: string
}

/** The questions behind each card: the card says how much, the assistant says why and what to do. */
const KPI_QUESTIONS: Record<string, string> = {
  asegurados: '¿Cómo viene la cartera: pólizas vigentes, negocio nuevo y renovación del mes?',
  solicitudes: '¿Qué solicitudes nuevas hay y cuáles conviene atender primero?',
  deuda: 'Explicame la deuda por cobrar: cuánto está vencido, de qué productores y con cuánto atraso.',
  siniestros: '¿Qué siniestros abiertos necesitan atención y qué falta en cada uno?',
}

function buildKpis(data: DashboardData): Kpi[] {
  const { kpis } = data
  return [
    {
      key: 'asegurados',
      label: 'Asegurados',
      value: String(kpis.insuredClients),
      hint: 'Clientes activos',
      icon: Users,
      tone: 'ember',
    },
    {
      key: 'solicitudes',
      label: 'Solicitudes nuevas',
      value: String(kpis.newRequests),
      hint: 'Sin contactar todavía',
      icon: FileText,
      tone: 'emerald',
    },
    {
      key: 'deuda',
      label: 'Deuda por cobrar',
      value: formatCurrency(kpis.totalDebt),
      hint: `${kpis.overdueInstallments} cuotas vencidas`,
      icon: Wallet,
      tone: 'red',
    },
    {
      key: 'siniestros',
      label: 'Siniestros abiertos',
      value: String(kpis.openClaims),
      hint: 'Pendientes o en proceso',
      icon: ShieldAlert,
      tone: 'amber',
    },
  ]
}

/**
 * The Owner's Inicio (Lucas, 18/11/2026): counts only, so it sees the panel is used in the principal: insured clients,
 * new requests, how much the bot attends this month and open claims. No amount.
 */
function buildOwnerKpis(data: DashboardData): Kpi[] {
  const { kpis, bot } = data
  const botKpi: Kpi = {
    key: 'bot',
    label: 'Uso del bot',
    value: bot?.rate == null ? '—' : `${bot.rate}%`,
    hint:
      !bot || bot.conversations === 0
        ? 'Sin conversaciones este mes'
        : `${bot.handledByBot} de ${bot.conversations} chats del mes sin pedir una persona`,
    icon: Bot,
    tone: 'emerald',
  }
  return [
    {
      key: 'asegurados',
      label: 'Asegurados',
      value: String(kpis.insuredClients),
      hint: 'Clientes activos',
      icon: Users,
      tone: 'ember',
    },
    {
      key: 'solicitudes',
      label: 'Solicitudes nuevas',
      value: String(kpis.newRequests),
      hint: 'Sin contactar todavía',
      icon: FileText,
      tone: 'amber',
    },
    botKpi,
    {
      key: 'siniestros',
      label: 'Siniestros abiertos',
      value: String(kpis.openClaims),
      hint: 'Pendientes o en proceso',
      icon: ShieldAlert,
      tone: 'red',
    },
  ]
}

/** The four numbers as one strip with dividers (PanelUI's StatStrip), each with its question to the assistant. */
function KpiRow({ data, owner }: { data: DashboardData; owner: boolean }) {
  const stats: Stat[] = (owner ? buildOwnerKpis(data) : buildKpis(data)).map(kpi => {
    const question = kpi.ask ?? KPI_QUESTIONS[kpi.key]
    return {
      key: kpi.key,
      label: kpi.label,
      value: kpi.value,
      hint: kpi.hint,
      icon: kpi.icon,
      color: TONE_COLORS[kpi.tone],
      corner: question ? (
        <AskAssistantButton
          question={question}
          label={`Preguntarle al asistente por ${kpi.label.toLowerCase()}`}
          variant="icon"
        />
      ) : undefined,
    }
  })
  return <StatStrip stats={stats} />
}

function ChartsSkeleton() {
  return (
    <Stack gap="md" mt="md">
      <Skeleton h={340} radius="md" />
      <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="md">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} h={300} radius="md" />
        ))}
      </SimpleGrid>
    </Stack>
  )
}

function DashboardSkeleton() {
  return (
    <>
      <Skeleton h={104} radius="md" />
      <ChartsSkeleton />
    </>
  )
}

/**
 * The office's numbers. Its own screen, Métricas (`metrics`), since Inicio became the assistant (8/12/2026); still
 * Inicio where there is no assistant.
 */
export function DashboardHome({ metrics = false }: { metrics?: boolean }) {
  // Opens on the office line for a SuperAdmin; see useScopeFilterState.
  const [scope, setScope] = useScopeFilterState()
  const { isOwner } = useRole()
  const acting = useActingPrincipal()
  // An Owner with a zone and «Todos»: the whole zone added up instead of one principal.
  const zoneId = isOwner && !acting.hasPrincipal && typeof acting.zone?.key === 'number' ? acting.zone.key : null
  const tenant = useTenantQueriesEnabled()
  const { data, isLoading, isError, refetch } = useDashboard(scope, tenant && zoneId === null)
  const zoneQuery = useZoneDashboard(zoneId)

  return (
    <PageContainer>
      <PageHeader
        title={metrics ? 'Métricas' : 'Hola de nuevo'}
        description={
          isOwner
            ? `Cuánto se usa el panel en ${zoneId !== null ? 'toda la zona' : 'este principal'}: asegurados, solicitudes, el bot y siniestros. Solo cantidades.`
            : 'Un resumen en vivo de tu operación: asegurados, solicitudes, cobranzas y siniestros.'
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
            {isLoading ? <DashboardSkeleton /> : null}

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
                <KpiRow data={data} owner={isOwner} />
                <DashboardCharts data={data} amounts={!isOwner} />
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
        <DashboardSkeleton />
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
          <KpiRow data={data} owner />
          <DashboardCharts data={data} amounts={false} />
        </>
      )}
    </Crossfade>
  )
}
