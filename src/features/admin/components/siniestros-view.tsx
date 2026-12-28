'use client'

import { useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileWarning,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'
import {
  ActionIcon,
  Avatar,
  Button,
  Group,
  Loader,
  Paper,
  Skeleton,
  Table,
  Text,
  TextInput,
  ThemeIcon,
} from '@mantine/core'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import type { AdminSiniestroDetail, SiniestroEstadoFilter } from '@/services/siniestros.service'
import { initials, RISK_LABELS, RiskIcon } from '../lib/asegurados-ui'
import { EstadoBadge, formatOccurredDate, tipoLabel } from '../lib/siniestros-ui'
import { useAdminSiniestros } from '../hooks/use-admin-siniestros'
import { useAdminSiniestrosStats } from '../hooks/use-admin-siniestros-stats'
import { SiniestroSheet } from './siniestro-sheet'
import type { ScopeFilterValue } from './scope-filter'
import { SectionScopeFilter } from './section-scope-filter'
import { RequirePrincipal } from './require-principal'
import { useScopeFilterState } from '../hooks/use-scope-filter-state'
import { useTenantQueriesEnabled } from '../hooks/use-tenant-queries'
import { useLinkedId } from '../hooks/use-panel-link'
import { useRecordPrefetch } from '../hooks/use-record-prefetch'
import { openShared } from '../lib/shared-element'
import { ClaimCoverageBadge } from './claim-coverage-banner'
import { Crossfade, listState } from './crossfade'
import { useShownView } from '../hooks/use-shown-view'
import { PageContainer, PageHeader, PanelState, StatStrip, type Stat } from './panel-ui'

const PAGE_SIZE = 25

// ─── Row ──────────────────────────────────────────────────────────────────────

function SiniestroRow({ siniestro, onSelect }: { siniestro: AdminSiniestroDetail; onSelect: () => void }) {
  const fullName = `${siniestro.client.lastName}, ${siniestro.client.firstName}`
  const prefetch = useRecordPrefetch()
  const vehiculo = siniestro.policy.vehicle
  const vehiculoLabel = vehiculo ? [vehiculo.brand, vehiculo.model].filter(Boolean).join(' ') : ''

  return (
    <Table.Tr
      role="button"
      tabIndex={0}
      data-help="siniestro-fila"
      aria-label={`Gestionar siniestro de ${fullName}`}
      className="group cursor-pointer focus-visible:bg-ember-soft/40 focus-visible:outline-none"
      onClick={e => openShared(e.currentTarget, onSelect)}
      {...prefetch.siniestro(siniestro.id)}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          openShared(e.currentTarget, onSelect)
        }
      }}
    >
      <Table.Td pl="md">
        <Group gap="sm" wrap="nowrap">
          <Avatar size={30} radius="xl" color="violet" variant="light" data-shared="mark">
            <span className="text-[11px] font-semibold">
              {initials(siniestro.client.firstName, siniestro.client.lastName)}
            </span>
          </Avatar>
          <div className="min-w-0">
            <Group gap="xs" wrap="nowrap">
              <Text size="sm" fw={500} truncate>
                {fullName}
              </Text>
              <ClaimCoverageBadge check={siniestro.coverageCheck} />
            </Group>
            <Text size="xs" c="dimmed">
              DNI <span className="font-mono tabular-nums">{siniestro.client.dni}</span>
              {vehiculo?.licensePlate && (
                <span className="ml-1.5 font-mono font-medium tracking-wider text-ink-3">{vehiculo.licensePlate}</span>
              )}
            </Text>
          </div>
        </Group>
      </Table.Td>

      <Table.Td className="hidden md:table-cell fold:hidden">
        <Group gap="xs" wrap="nowrap">
          <ThemeIcon variant="light" color="gray" size={22} radius="sm" title={RISK_LABELS[siniestro.policy.riskType]}>
            <RiskIcon type={siniestro.policy.riskType} className="size-3.5" />
          </ThemeIcon>
          <div className="min-w-0">
            {vehiculoLabel && (
              <Text size="sm" truncate className="text-ink-3">
                {vehiculoLabel}
              </Text>
            )}
            <Text size="xs" c="dimmed" className="font-mono tabular-nums">
              #{siniestro.policy.certificateNumber}
            </Text>
          </div>
        </Group>
      </Table.Td>

      <Table.Td className="fold:order-1 fold:flex fold:items-baseline fold:gap-2 fold:[--fold-indent:41px]">
        <Text size="sm" className="text-ink-3">
          {tipoLabel(siniestro.type)}
        </Text>
        <Text size="xs" c="dimmed" className="font-mono whitespace-nowrap tabular-nums">
          {formatOccurredDate(siniestro.occurredAt)}
        </Text>
      </Table.Td>

      <Table.Td>
        <EstadoBadge estado={siniestro.status} />
      </Table.Td>

      <Table.Td pr="md" ta="right" className="fold:order-1">
        <Group gap="xs" justify="flex-end" wrap="nowrap">
          {siniestro.insurerClaimNumber ? (
            <span className="font-mono text-[12.5px] text-ink-3 tabular-nums">{siniestro.insurerClaimNumber}</span>
          ) : (
            <Text span size="xs" c="yellow" fw={500} className="inline-flex items-center gap-1 whitespace-nowrap">
              <FileWarning className="size-3.5" />
              Sin N°
            </Text>
          )}
          <ChevronRight className="size-4 text-faint opacity-0 transition-opacity group-hover:opacity-100 fold:hidden" />
        </Group>
      </Table.Td>
    </Table.Tr>
  )
}

// ─── KPI cards ────────────────────────────────────────────────────────────────

function KpiRow({
  stats,
}: {
  stats?: { pending: number; inProgress: number; resolved: number; withoutInsurerNumber: number }
}) {
  const kpis: Stat[] = stats
    ? [
        { key: 'pend', label: 'Pendientes', value: stats.pending, icon: Clock, color: 'yellow' },
        { key: 'proc', label: 'En proceso', value: stats.inProgress, icon: RefreshCw, color: 'blue' },
        { key: 'resu', label: 'Resueltos', value: stats.resolved, icon: CheckCircle2, color: 'green' },
        {
          key: 'sinnro',
          label: 'Sin N° compañía',
          value: stats.withoutInsurerNumber,
          icon: FileWarning,
          color: 'red',
        },
      ]
    : []

  return (
    <Crossfade swapKey={stats ? 'ready' : 'loading'} className="mb-4">
      {stats ? <StatStrip stats={kpis} /> : <Skeleton h={98} radius="md" />}
    </Crossfade>
  )
}

// ─── Segmented filter ───────────────────────────────────────────────────────────

const FILTERS: { value: SiniestroEstadoFilter; label: string }[] = [
  { value: 'pending', label: 'Pendientes' },
  { value: 'in_progress', label: 'En proceso' },
  { value: 'resolved', label: 'Resueltos' },
  { value: 'todos', label: 'Todos' },
]

function filterCount(
  stats: { pending: number; inProgress: number; resolved: number } | undefined,
  value: SiniestroEstadoFilter,
): number {
  if (!stats) return 0
  switch (value) {
    case 'pending':
      return stats.pending
    case 'in_progress':
      return stats.inProgress
    case 'resolved':
      return stats.resolved
    case 'todos':
      return stats.pending + stats.inProgress + stats.resolved
  }
}

// ─── Main view ────────────────────────────────────────────────────────────────

export function SiniestrosView() {
  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput, 350)
  const [filter, setFilter] = useState<SiniestroEstadoFilter>('pending')
  // Opens on the office line for a SuperAdmin; see useScopeFilterState.
  const [scope, setScope] = useScopeFilterState()
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  // ?siniestro=ID (the assistant's links) opens that claim.
  const clearLinkedClaim = useLinkedId('siniestro', setSelectedId)

  const handleSearch = (value: string) => {
    setSearchInput(value)
    setPage(1)
  }
  const handleFilter = (value: SiniestroEstadoFilter) => {
    setFilter(value)
    setPage(1)
  }
  const handleScope = (value: ScopeFilterValue) => {
    setScope(value)
    setPage(1)
  }

  // Nothing loads while an Owner's zone change left it without a principal (RequirePrincipal shows why).
  const tenantEnabled = useTenantQueriesEnabled()
  const { data, isLoading, isError, isFetching, isPlaceholderData } = useAdminSiniestros(
    { search, status: filter === 'todos' ? undefined : filter, ...scope, page, pageSize: PAGE_SIZE },
    tenantEnabled,
  )
  const { data: stats } = useAdminSiniestrosStats(tenantEnabled)
  const shown = useShownView({ filter, scope, page }, isPlaceholderData)

  const rows = data?.data ?? []
  const total = data?.total ?? 0
  const totalPages = data?.totalPages ?? 1
  const rangeStart = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const rangeEnd = Math.min(page * PAGE_SIZE, total)

  return (
    <PageContainer>
      <PageHeader
        title="Siniestros"
        icon={AlertTriangle}
        description="Seguí las denuncias de tu cartera, cargá el número de compañía y actualizá su estado."
        actions={
          <div className="flex w-full max-w-md flex-wrap items-center gap-2">
            <SectionScopeFilter value={scope} onChange={handleScope} className="shrink-0" />
            {tenantEnabled && (
              <TextInput
                size="sm"
                placeholder="Buscar nombre, DNI, patente, certificado o N°…"
                value={searchInput}
                onChange={e => handleSearch(e.target.value)}
                leftSection={<Search className="size-4" />}
                rightSection={
                  isFetching && !isLoading && searchInput ? (
                    <Loader size={14} color="gray" />
                  ) : searchInput ? (
                    <ActionIcon
                      variant="subtle"
                      color="gray"
                      size="sm"
                      radius="xl"
                      aria-label="Limpiar búsqueda"
                      onClick={() => handleSearch('')}
                    >
                      <X className="size-3.5" />
                    </ActionIcon>
                  ) : null
                }
                className="min-w-48 flex-1 max-sm:min-w-full"
              />
            )}
          </div>
        }
      />

      <RequirePrincipal showFilter={false}>
        <KpiRow stats={stats} />

        <Group gap={6} mb="md">
          {FILTERS.map(option => {
            const active = filter === option.value
            return (
              <Button
                key={option.value}
                size="compact-sm"
                variant={active ? 'light' : 'default'}
                aria-pressed={active}
                onClick={() => handleFilter(option.value)}
                fw={500}
                rightSection={
                  <span className="font-mono font-semibold tabular-nums">{filterCount(stats, option.value)}</span>
                }
              >
                {option.label}
              </Button>
            )
          })}
        </Group>

        <Crossfade swapKey={listState({ isLoading, isError, isEmpty: rows.length === 0 })}>
          <Crossfade swapKey={shown.key}>
            <Paper withBorder radius="md" className="overflow-hidden">
              <Table.ScrollContainer minWidth={640} className="table-fold">
                <Table fz={13} verticalSpacing={8} horizontalSpacing="sm" highlightOnHover>
                  <Table.Thead className="bg-secondary/40">
                    <Table.Tr className="text-[11px] tracking-wide whitespace-nowrap text-muted-foreground uppercase [&>th]:font-medium">
                      <Table.Th pl="md">Asegurado / Patente</Table.Th>
                      <Table.Th className="hidden md:table-cell">Póliza</Table.Th>
                      <Table.Th>Tipo / Fecha del hecho</Table.Th>
                      <Table.Th>Estado</Table.Th>
                      <Table.Th pr="md" ta="right">
                        N° compañía
                      </Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody className={isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
                    {isLoading &&
                      Array.from({ length: 6 }).map((_, i) => (
                        <Table.Tr key={i}>
                          <Table.Td pl="md">
                            <Group gap="sm" wrap="nowrap">
                              <Skeleton h={30} w={30} circle />
                              <div className="space-y-1.5">
                                <Skeleton h={14} w={128} radius="sm" />
                                <Skeleton h={12} w={80} radius="sm" />
                              </div>
                            </Group>
                          </Table.Td>
                          <Table.Td className="hidden md:table-cell">
                            <Skeleton h={22} w={112} radius="sm" />
                          </Table.Td>
                          <Table.Td>
                            <Skeleton h={18} w={64} radius="sm" />
                          </Table.Td>
                          <Table.Td>
                            <Skeleton h={18} w={80} radius="sm" />
                          </Table.Td>
                          <Table.Td pr="md">
                            <Skeleton h={18} w={80} ml="auto" radius="sm" />
                          </Table.Td>
                        </Table.Tr>
                      ))}

                    {isError && (
                      <Table.Tr>
                        <Table.Td colSpan={5} p={0}>
                          <PanelState kind="error" bare title="No se pudieron cargar los siniestros." />
                        </Table.Td>
                      </Table.Tr>
                    )}

                    {!isLoading && !isError && rows.length === 0 && (
                      <Table.Tr>
                        <Table.Td colSpan={5} p={0}>
                          <PanelState
                            kind="empty"
                            bare
                            icon={CheckCircle2}
                            title={
                              search
                                ? 'No se encontraron siniestros para esa búsqueda.'
                                : 'No hay siniestros en este estado.'
                            }
                          />
                        </Table.Td>
                      </Table.Tr>
                    )}

                    {!isLoading &&
                      rows.map(siniestro => (
                        <SiniestroRow
                          key={siniestro.id}
                          siniestro={siniestro}
                          onSelect={() => setSelectedId(siniestro.id)}
                        />
                      ))}
                  </Table.Tbody>
                </Table>
              </Table.ScrollContainer>
            </Paper>
          </Crossfade>

          {!isLoading && !isError && total > 0 && (
            <Group justify="space-between" gap="sm" mt="sm">
              <Text size="xs" c="dimmed">
                Mostrando{' '}
                <span className="font-mono font-medium text-ink-3 tabular-nums">
                  {rangeStart}–{rangeEnd}
                </span>{' '}
                de <span className="font-mono font-medium text-ink-3 tabular-nums">{total}</span>{' '}
                {total === 1 ? 'siniestro' : 'siniestros'}
              </Text>

              {totalPages > 1 && (
                <Group gap="xs">
                  <Button
                    type="button"
                    size="xs"
                    variant="default"
                    disabled={page <= 1}
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    leftSection={<ChevronLeft className="size-4" />}
                  >
                    Anterior
                  </Button>
                  <Text size="xs" c="dimmed">
                    Página <span className="font-mono font-medium text-ink-3 tabular-nums">{page}</span> de{' '}
                    <span className="font-mono tabular-nums">{totalPages}</span>
                  </Text>
                  <Button
                    type="button"
                    size="xs"
                    variant="default"
                    disabled={page >= totalPages}
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    rightSection={<ChevronRight className="size-4" />}
                  >
                    Siguiente
                  </Button>
                </Group>
              )}
            </Group>
          )}
        </Crossfade>
      </RequirePrincipal>

      <SiniestroSheet
        siniestroId={selectedId}
        known={rows.find(siniestro => siniestro.id === selectedId)}
        onClose={() => {
          setSelectedId(null)
          clearLinkedClaim()
        }}
      />
    </PageContainer>
  )
}
