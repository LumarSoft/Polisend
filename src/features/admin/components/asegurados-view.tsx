'use client'

import { useState } from 'react'
import { ChevronRight, Phone, Search, ShieldAlert, Users } from 'lucide-react'
import { Avatar, Badge, Button, Group, Paper, Skeleton, Table, Text, TextInput, ThemeIcon } from '@mantine/core'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import type { AdminClientSummary, ClientEstadoFilter, ClientSort, RiskType } from '@/types/api/clients'
import { useAdminClients } from '../hooks/use-admin-clients'
import { useRecordPrefetch } from '../hooks/use-record-prefetch'
import { openShared } from '../lib/shared-element'
import { useTenantQueriesEnabled } from '../hooks/use-tenant-queries'
import type { ScopeFilterValue } from './scope-filter'
import { SectionScopeFilter } from './section-scope-filter'
import { RequirePrincipal } from './require-principal'
import { useScopeFilterState } from '../hooks/use-scope-filter-state'
import { useLinkedClient } from '../hooks/use-linked-client'
import { usePlanFeature } from '../hooks/use-billing'
import { OverinsuranceModal } from './overinsurance-modal'
import {
  clientStatus,
  cuotaPaymentStatus,
  formatCalendarDay,
  initials,
  nearestExpiry,
  ramoSummary,
  relativeDays,
  RISK_LABELS,
  RiskIcon,
} from '../lib/asegurados-ui'
import { AseguradoSheet } from './asegurado-sheet'
import { AseguradosFilters } from './asegurados-filters'
import { AseguradosStats } from './asegurados-stats'
import { ListPagination } from './list-pagination'
import { Crossfade, listState } from './crossfade'
import { useShownView } from '../hooks/use-shown-view'
import { PageContainer, PageHeader, PanelState } from './panel-ui'

const PAGE_SIZE = 20

function PoliciesCell({ polizas }: { polizas: AdminClientSummary['policies'] }) {
  if (polizas.length === 0) {
    return (
      <Text size="xs" c="dimmed">
        Sin pólizas
      </Text>
    )
  }

  const { ramos, dominio, vigentes } = ramoSummary(polizas)

  return (
    <div className="flex flex-col gap-1.5">
      <Group gap={10} wrap="nowrap">
        <Group gap={4} wrap="nowrap">
          {ramos.slice(0, 3).map(ramo => (
            <ThemeIcon key={ramo} variant="default" size={24} radius="sm" title={RISK_LABELS[ramo]}>
              <RiskIcon type={ramo} className="size-3.5" />
            </ThemeIcon>
          ))}
          {ramos.length > 3 && (
            <Text size="xs" c="dimmed" className="font-mono tabular-nums">
              +{ramos.length - 3}
            </Text>
          )}
        </Group>
        {dominio && <span className="font-mono text-[12px] font-medium tracking-wider text-ink-3">{dominio}</span>}
      </Group>
      <Text size="xs" c="dimmed">
        <span className="font-mono tabular-nums">{polizas.length}</span> {polizas.length === 1 ? 'póliza' : 'pólizas'} ·{' '}
        {vigentes > 0 ? (
          <span className="text-emerald-700 dark:text-emerald-400">
            <span className="font-mono tabular-nums">{vigentes}</span> {vigentes === 1 ? 'vigente' : 'vigentes'}
          </span>
        ) : (
          <span className="text-destructive">sin vigentes</span>
        )}
      </Text>
    </div>
  )
}

function NextExpiryCell({ polizas }: { polizas: AdminClientSummary['policies'] }) {
  const expiry = nearestExpiry(polizas.map(p => p.validTo))
  if (!expiry) return <span className="text-faint-2">—</span>

  const soon = expiry.daysLeft <= 30
  return (
    <Group gap={10} wrap="nowrap">
      <span className={`size-1.5 shrink-0 rounded-full ${soon ? 'bg-amber-2' : 'bg-emerald-500'}`} />
      <div className="leading-tight">
        <div
          className={`font-mono whitespace-nowrap tabular-nums ${soon ? 'font-medium text-amber-700 dark:text-amber' : 'text-ink-3'}`}
        >
          {formatCalendarDay(expiry.date.toISOString())}
        </div>
        <Text size="xs" c="dimmed">
          {relativeDays(expiry.daysLeft)}
        </Text>
      </div>
    </Group>
  )
}

function ClientRow({ client, onSelect }: { client: AdminClientSummary; onSelect: () => void }) {
  const status = clientStatus(client.policies)
  const pagoStatus = cuotaPaymentStatus(client.installmentStats)
  const prefetch = useRecordPrefetch()

  return (
    <Table.Tr
      data-help="asegurado-fila"
      className="group cursor-pointer"
      onClick={e => openShared(e.currentTarget, onSelect)}
      {...prefetch.client(client.id)}
    >
      <Table.Td pl="md">
        <Group gap="sm" wrap="nowrap">
          <div className="relative shrink-0">
            <Avatar size={32} radius="xl" color="violet" variant="light" data-shared="mark">
              <span className="text-[12px] font-semibold">{initials(client.firstName, client.lastName)}</span>
            </Avatar>
            <span
              title={status.label}
              className={`absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-card ${status.dot}`}
            />
          </div>
          <div className="min-w-0">
            <Text size="sm" fw={500} truncate data-shared="name" className="w-fit max-w-full">
              {client.lastName}, {client.firstName}
            </Text>
            <Text size="xs" c="dimmed">
              DNI <span className="font-mono tabular-nums">{client.dni}</span>
            </Text>
          </div>
        </Group>
      </Table.Td>

      <Table.Td className="hidden lg:table-cell fold:hidden">
        <div className="space-y-0.5">
          {client.email && <div className="text-ink-3">{client.email}</div>}
          {client.phone && (
            <Group gap={4} wrap="nowrap" className="text-[12px] text-muted-foreground">
              <Phone className="size-3" />
              <span className="font-mono tabular-nums">{client.phone}</span>
            </Group>
          )}
        </div>
      </Table.Td>

      <Table.Td className="fold:order-1 fold:[--fold-indent:43px]">
        <PoliciesCell polizas={client.policies} />
      </Table.Td>

      <Table.Td className="hidden sm:table-cell fold:block fold:text-right">
        {pagoStatus.key !== 'sin_cuotas' && (
          <Badge variant="light" color={pagoStatus.color} size="sm" radius="sm">
            {pagoStatus.label}
          </Badge>
        )}
      </Table.Td>

      <Table.Td className="hidden md:table-cell fold:order-1 fold:block">
        <NextExpiryCell polizas={client.policies} />
      </Table.Td>

      <Table.Td pr="md" ta="right" className="fold:hidden">
        <ChevronRight className="ml-auto size-4 -translate-x-1 text-faint-2 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
      </Table.Td>
    </Table.Tr>
  )
}

export function AseguradosView() {
  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput, 350)
  const [riskType, setRiskType] = useState<RiskType | undefined>()
  const [estado, setEstado] = useState<ClientEstadoFilter | undefined>()
  const [sort, setSort] = useState<ClientSort>('nombre_asc')
  // Opens on the office line for a SuperAdmin; see useScopeFilterState.
  const [scope, setScope] = useScopeFilterState()
  const [page, setPage] = useState(1)
  // The open file; `?cliente=ID` (a link of the assistant) opens it too.
  const { selectedId, open: setSelectedId, close: closeClient } = useLinkedClient()
  // «Sobreseguros»: every role of the organization, when its plan includes the report (known, never guessed). The API
  // gives an administrator only the policies of their own codes.
  const [overinsuranceOpen, setOverinsuranceOpen] = useState(false)
  // Nothing loads while an Owner's zone change left it without a principal (RequirePrincipal shows why).
  const tenantEnabled = useTenantQueriesEnabled()
  const overinsurance = usePlanFeature('overinsurance_report', tenantEnabled)
  const showOverinsurance = overinsurance.known && overinsurance.included

  const handleScope = (value: ScopeFilterValue) => {
    setScope(value)
    setPage(1)
  }

  // Any filter/search change resets pagination back to the first page.
  const handleSearch = (value: string) => {
    setSearchInput(value)
    setPage(1)
  }
  const handleRiskType = (value?: RiskType) => {
    setRiskType(value)
    setPage(1)
  }
  const handleEstado = (value?: ClientEstadoFilter) => {
    setEstado(value)
    setPage(1)
  }
  const handleSort = (value: ClientSort) => {
    setSort(value)
    setPage(1)
  }

  const { data, isLoading, isError, isPlaceholderData } = useAdminClients(
    { search, riskType, status: estado, sort, ...scope, page, pageSize: PAGE_SIZE },
    tenantEnabled,
  )
  const shown = useShownView({ riskType, estado, sort, scope, page }, isPlaceholderData)

  const clients = data?.data ?? []
  const total = data?.total ?? 0
  const totalPages = data?.totalPages ?? 1

  return (
    <PageContainer>
      <PageHeader
        title="Asegurados"
        icon={Users}
        description="Gestioná tu cartera de asegurados, sus pólizas y vencimientos."
        actions={
          <>
            <SectionScopeFilter value={scope} onChange={handleScope} className="shrink-0" />
            {showOverinsurance && (
              <Button
                data-help="asegurados-sobreseguros"
                size="sm"
                variant="default"
                leftSection={<ShieldAlert className="size-4" />}
                onClick={() => setOverinsuranceOpen(true)}
                className="shrink-0"
              >
                Sobreseguros
              </Button>
            )}
            <div data-help="asegurados-buscar" className="w-full min-w-48 sm:w-72">
              <TextInput
                size="sm"
                placeholder="Buscar nombre, DNI, email, patente…"
                value={searchInput}
                onChange={e => handleSearch(e.currentTarget.value)}
                leftSection={<Search className="size-4" />}
              />
            </div>
          </>
        }
      />

      <RequirePrincipal showFilter={false}>
        <AseguradosStats activeEstado={estado} onSelectEstado={handleEstado} scope={scope} />

        <AseguradosFilters
          riskType={riskType}
          estado={estado}
          sort={sort}
          onRiskTypeChange={handleRiskType}
          onEstadoChange={handleEstado}
          onSortChange={handleSort}
        />

        <Crossfade swapKey={listState({ isLoading, isError, isEmpty: clients.length === 0 })}>
          <Crossfade swapKey={shown.key}>
            <Paper withBorder radius="md" className="overflow-hidden">
              <Table.ScrollContainer minWidth={360} className="table-fold">
                <Table fz={13} verticalSpacing={8} horizontalSpacing="xs" highlightOnHover>
                  <Table.Thead className="bg-secondary/40">
                    <Table.Tr className="text-[11px] tracking-wide whitespace-nowrap text-muted-foreground uppercase [&>th]:font-medium">
                      <Table.Th pl="md">Asegurado</Table.Th>
                      <Table.Th className="hidden lg:table-cell">Contacto</Table.Th>
                      <Table.Th>Pólizas</Table.Th>
                      <Table.Th className="hidden sm:table-cell">Pagos</Table.Th>
                      <Table.Th className="hidden md:table-cell">Próx. vencimiento</Table.Th>
                      <Table.Th w={32} pr="md" />
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody className={isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
                    {isLoading &&
                      Array.from({ length: 6 }).map((_, i) => (
                        <Table.Tr key={i}>
                          <Table.Td pl="md">
                            <Group gap="sm" wrap="nowrap">
                              <Skeleton circle height={32} />
                              <div className="space-y-1.5">
                                <Skeleton h={14} w={128} />
                                <Skeleton h={12} w={80} />
                              </div>
                            </Group>
                          </Table.Td>
                          <Table.Td className="hidden lg:table-cell">
                            <Skeleton h={14} w={160} />
                          </Table.Td>
                          <Table.Td>
                            <Skeleton h={24} w={112} />
                          </Table.Td>
                          <Table.Td className="hidden sm:table-cell">
                            <Skeleton h={18} w={80} />
                          </Table.Td>
                          <Table.Td className="hidden md:table-cell">
                            <Skeleton h={32} w={96} />
                          </Table.Td>
                          <Table.Td pr="md" />
                        </Table.Tr>
                      ))}

                    {isError && (
                      <Table.Tr>
                        <Table.Td colSpan={6} p={0}>
                          <PanelState kind="error" title="No se pudieron cargar los asegurados." bare />
                        </Table.Td>
                      </Table.Tr>
                    )}

                    {!isLoading && !isError && clients.length === 0 && (
                      <Table.Tr>
                        <Table.Td colSpan={6} p={0}>
                          <PanelState
                            kind="empty"
                            icon={Users}
                            title={
                              search || riskType || estado
                                ? 'No se encontraron asegurados con esos filtros.'
                                : 'Todavía no hay asegurados.'
                            }
                            bare
                          />
                        </Table.Td>
                      </Table.Tr>
                    )}

                    {!isLoading &&
                      clients.map(client => (
                        <ClientRow key={client.id} client={client} onSelect={() => setSelectedId(client.id)} />
                      ))}
                  </Table.Tbody>
                </Table>
              </Table.ScrollContainer>
            </Paper>
          </Crossfade>

          {!isLoading && !isError && (
            <ListPagination
              page={page}
              pageSize={PAGE_SIZE}
              total={total}
              totalPages={totalPages}
              noun={['asegurado', 'asegurados']}
              onPageChange={setPage}
              className="mt-3"
            />
          )}
        </Crossfade>

        <AseguradoSheet
          clientId={selectedId}
          known={clients.find(client => client.id === selectedId)}
          onClose={closeClient}
        />
        {showOverinsurance && (
          <OverinsuranceModal
            opened={overinsuranceOpen}
            onClose={() => setOverinsuranceOpen(false)}
            onOpenClient={setSelectedId}
          />
        )}
      </RequirePrincipal>
    </PageContainer>
  )
}
