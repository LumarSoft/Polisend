'use client'

import { useState, type ReactNode } from 'react'
import { AlertTriangle, Ban, CheckCircle2, ChevronRight, Mail, Phone, Search, Users, Wallet, X } from 'lucide-react'
import {
  ActionIcon,
  Avatar,
  Badge,
  Group,
  Loader,
  Paper,
  SegmentedControl,
  Select,
  Skeleton,
  Table,
  Tabs,
  Text,
  TextInput,
  Tooltip,
} from '@mantine/core'
import { WhatsAppIcon } from '@/components/ui/brand-icons'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import type { CobranzaCliente, CobranzaEstadoFilter, CobranzasStats } from '@/types/api/cobranzas'
import { useCobranzas } from '../hooks/use-cobranzas'
import { usePanelBrand } from '../hooks/use-panel-brand'
import { useCobranzasStats } from '../hooks/use-cobranzas-stats'
import { SectionScopeFilter } from './section-scope-filter'
import { RequirePrincipal } from './require-principal'
import { useScopeFilterState } from '../hooks/use-scope-filter-state'
import { useTenantQueriesEnabled } from '../hooks/use-tenant-queries'
import {
  buildCobranzaWhatsappUrl,
  formatCurrency,
  initials,
  overdueLabel,
  RISK_LABELS,
  RiskIcon,
} from '../lib/asegurados-ui'
import { useRecordPrefetch } from '../hooks/use-record-prefetch'
import { openShared } from '../lib/shared-element'
import { AseguradoSheet, type KnownClient } from './asegurado-sheet'
import { COBRANZAS_HEAD_ROW, CobranzasPager, CobranzasSortSelect, COBRANZA_SORT_PARAM } from './cobranzas-sort-select'
import { ExpiredPoliciesTab } from './expired-policies-tab'
import { useAddressFilters, useAddressRecord, useLastPage, useUrlTab } from '../hooks/use-address'
import { PAGE_PARAM, choice, labelParam } from '../lib/address-params'
import { AskAssistantButton } from './assistant-launcher'
import { Crossfade, listState } from './crossfade'
import { useShownView } from '../hooks/use-shown-view'
import { PageContainer, PageHeader, PanelState, StatStrip, type Stat } from './panel-ui'
import { TabsList } from './tabs-list'

const PAGE_SIZE = 25

// ─── Debt pills ───────────────────────────────────────────────────────────────

function DebtPills({ client }: { client: CobranzaCliente }) {
  const pills = [
    { n: client.overdueCount, label: 'vencidas', color: 'red' },
    { n: client.rejectedCount, label: 'rechazadas', color: 'red' },
    { n: client.pendingCount, label: 'pendientes', color: 'yellow' },
  ].filter(p => p.n > 0)

  if (pills.length === 0) {
    return (
      <Badge variant="light" color="green" size="sm" radius="sm" leftSection={<CheckCircle2 className="size-3" />}>
        Al día
      </Badge>
    )
  }

  return (
    <Group gap={6}>
      {pills.map(p => (
        <Badge key={p.label} variant="light" color={p.color} size="sm" radius="sm">
          <span className="font-mono tabular-nums">{p.n}</span> {p.label}
        </Badge>
      ))}
    </Group>
  )
}

// ─── Row ────────────────────────────────────────────────────────────────────────

function MontoCell({ client }: { client: CobranzaCliente }) {
  const isUrgent = client.overdueCount > 0 || client.rejectedCount > 0
  const overdueText = overdueLabel(client.oldestOverdueDate)
  const owes = parseFloat(client.totalDebt) > 0
  const unpaidCount = client.overdueCount + client.rejectedCount + client.pendingCount

  const amountCls = isUrgent ? 'text-destructive' : client.pendingCount > 0 ? 'text-amber-700 dark:text-amber' : ''

  let sublabel: string
  if (overdueText) sublabel = `Vencida ${overdueText}`
  else if (client.rejectedCount > 0) sublabel = 'Rechazada'
  else if (client.pendingCount > 0) sublabel = 'Por vencer'
  else sublabel = 'Adeudado'

  return (
    <>
      <Text fz={14} fw={600} lh={1.1} className={`font-mono whitespace-nowrap tabular-nums ${amountCls}`}>
        {owes ? formatCurrency(client.totalDebt) : `${unpaidCount} sin pagar`}
      </Text>
      <Text
        fz={10.5}
        tt="uppercase"
        lts="0.08em"
        mt={4}
        c={overdueText ? 'red' : 'dimmed'}
        fw={overdueText ? 500 : 400}
      >
        {sublabel}
      </Text>
    </>
  )
}

/** A contact button of a row: an icon link with its tooltip. */
function ContactLink({
  href,
  label,
  external = false,
  className,
  dataHelp,
  children,
}: {
  href: string
  label: string
  external?: boolean
  className?: string
  dataHelp?: string
  children: ReactNode
}) {
  return (
    <Tooltip label={label} openDelay={150}>
      <ActionIcon
        component="a"
        href={href}
        target={external ? '_blank' : undefined}
        rel={external ? 'noopener noreferrer' : undefined}
        variant="subtle"
        color="gray"
        aria-label={label}
        data-help={dataHelp}
        className={className}
      >
        {children}
      </ActionIcon>
    </Tooltip>
  )
}

function CobranzaRow({ client, onSelect }: { client: CobranzaCliente; onSelect: () => void }) {
  const fullName = `${client.lastName}, ${client.firstName}`
  const { signature } = usePanelBrand()
  const prefetch = useRecordPrefetch()
  return (
    <Table.Tr
      role="button"
      tabIndex={0}
      aria-label={`Ver detalle de ${fullName}`}
      className="group cursor-pointer focus-visible:bg-(--mantine-primary-color-light) focus-visible:outline-none"
      onClick={e => openShared(e.currentTarget, onSelect)}
      {...prefetch.client(client.id)}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          openShared(e.currentTarget, onSelect)
        }
      }}
    >
      <Table.Td pl="md">
        <Group gap="sm" wrap="nowrap">
          <Avatar size={30} radius="xl" color="violet" variant="light" data-shared="mark" className="shrink-0">
            <span className="text-[11px] font-semibold">{initials(client.firstName, client.lastName)}</span>
          </Avatar>
          <div className="min-w-0">
            <Text size="sm" fw={500} truncate data-shared="name" className="w-fit max-w-full">
              {fullName}
            </Text>
            <Text size="xs" c="dimmed">
              DNI <span className="font-mono tabular-nums">{client.dni}</span>
            </Text>
          </div>
        </Group>
      </Table.Td>

      <Table.Td className="hidden lg:table-cell fold:hidden">
        <Group gap={10} wrap="nowrap">
          <Group gap={4} wrap="nowrap">
            {client.riskTypes.slice(0, 3).map(ramo => (
              <span
                key={ramo}
                title={RISK_LABELS[ramo]}
                className="flex size-6 items-center justify-center rounded-sm border border-line-2 bg-secondary/60 text-ink-3"
              >
                <RiskIcon type={ramo} className="size-3.5" />
              </span>
            ))}
          </Group>
          {client.licensePlate && (
            <span className="font-mono text-[12px] font-medium tracking-wider text-ink-3">{client.licensePlate}</span>
          )}
        </Group>
        {client.paymentMethods.length > 0 && (
          <Text size="xs" c="dimmed" mt={4}>
            {client.paymentMethods.join(' · ')}
          </Text>
        )}
      </Table.Td>

      <Table.Td className="fold:order-1 fold:[--fold-indent:41px] fold:max-[359px]:[--fold-indent:0px]">
        <DebtPills client={client} />
      </Table.Td>

      <Table.Td ta="right">
        <MontoCell client={client} />
      </Table.Td>

      <Table.Td pr="md" ta="right" className="fold:order-1">
        <Group gap={2} justify="flex-end" wrap="nowrap" onClick={e => e.stopPropagation()}>
          {client.phone && (
            <ContactLink
              href={buildCobranzaWhatsappUrl(client.phone, { ...client, signature })}
              label="Recordar pago por WhatsApp"
              external
              dataHelp="cobranza-whatsapp"
            >
              <WhatsAppIcon className="size-4" />
            </ContactLink>
          )}
          {client.phone && (
            <ContactLink href={`tel:${client.phone}`} label="Llamar">
              <Phone className="size-4" />
            </ContactLink>
          )}
          {client.email && (
            <ContactLink
              href={`mailto:${client.email}`}
              label="Enviar email"
              className="hidden sm:inline-flex fold:hidden"
            >
              <Mail className="size-4" />
            </ContactLink>
          )}
          <ChevronRight className="size-4 text-faint opacity-0 transition-opacity group-hover:opacity-100 fold:hidden" />
        </Group>
      </Table.Td>
    </Table.Tr>
  )
}

// ─── KPI strip ────────────────────────────────────────────────────────────────

function buildKpis(stats: CobranzasStats): Stat[] {
  return [
    {
      key: 'deuda',
      label: 'Deuda total',
      value: formatCurrency(stats.totalDebt),
      icon: Wallet,
      color: 'red',
    },
    {
      key: 'deudores',
      label: 'Clientes con deuda',
      value: String(stats.clientsWithDebt),
      icon: Users,
      color: 'violet',
    },
    {
      key: 'vencidas',
      label: 'Cuotas vencidas',
      value: String(stats.overdueInstallments),
      icon: AlertTriangle,
      color: 'red',
    },
    {
      key: 'rechazadas',
      label: 'Cuotas rechazadas',
      value: String(stats.rejectedInstallments),
      icon: Ban,
      color: 'yellow',
    },
  ]
}

function KpiRow({ stats }: { stats?: CobranzasStats }) {
  return (
    <Crossfade swapKey={stats ? 'ready' : 'loading'} className="mb-6">
      {stats ? <StatStrip stats={buildKpis(stats)} /> : <Skeleton h={92} radius="md" />}
    </Crossfade>
  )
}

// ─── Segmented filter ───────────────────────────────────────────────────────────

const FILTERS: { value: CobranzaEstadoFilter; label: string }[] = [
  { value: 'vencidas', label: 'Vencidas' },
  { value: 'rechazadas', label: 'Rechazadas' },
  { value: 'pendientes', label: 'Pendientes' },
  { value: 'todas', label: 'Toda la deuda' },
]

function filterCount(stats: CobranzasStats | undefined, value: CobranzaEstadoFilter): number {
  if (!stats) return 0
  switch (value) {
    case 'vencidas':
      return stats.clientsWithOverdue
    case 'rechazadas':
      return stats.clientsWithRejected
    case 'pendientes':
      return stats.clientsWithPending
    case 'todas':
      return stats.clientsWithDebt
  }
}

// ─── Medio de pago filter ──────────────────────────────────────────────────────

/** The "every medio de pago" option (the native select's empty value). */
const ALL_METHODS = 'all'

/** Triunfo's medios de pago found in scope ("Plan De Pago", "Convenio"…): the office works one at a time. */
function PaymentMethodFilter({
  value,
  options,
  onChange,
}: {
  value: string
  options: string[]
  onChange: (value: string) => void
}) {
  // Keep the chosen one listed while the stats of another scope load.
  const choices = value && !options.includes(value) ? [value, ...options] : options
  return (
    <Select
      size="sm"
      className="w-[220px] max-sm:w-full"
      value={value || ALL_METHODS}
      data={[{ value: ALL_METHODS, label: 'Todos los medios de pago' }, ...choices]}
      allowDeselect={false}
      onChange={next => next !== null && onChange(next === ALL_METHODS ? '' : next)}
      aria-label="Filtrar por medio de pago"
    />
  )
}

// ─── Main view ────────────────────────────────────────────────────────────────

type CobranzasTab = 'cuotas' | 'vencidas'

const ADDRESS_FILTERS = {
  filter: choice(
    'estado',
    FILTERS.map(option => option.value),
    'vencidas',
  ),
  sort: COBRANZA_SORT_PARAM,
  paymentMethod: labelParam('medio'),
  page: PAGE_PARAM,
}

export function CobranzasView() {
  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput, 350)
  const [{ filter, sort, paymentMethod, page }, setFilters] = useAddressFilters(ADDRESS_FILTERS)
  // Opens on the office line for a SuperAdmin; see useScopeFilterState.
  const [scope, setScope] = useScopeFilterState()
  const client = useAddressRecord('cliente')
  // The row it opened from: its header shows while the rest loads.
  const [known, setKnown] = useState<KnownClient | null>(null)
  // "Cuotas" is the debt worklist; "Pólizas vencidas" the renewals one. Both share the filters above.
  const [tab, setTab] = useUrlTab<CobranzasTab>(['cuotas', 'vencidas'], 'cuotas')

  const handleSearch = (value: string) => {
    setSearchInput(value)
    setFilters({ page: 1 })
  }
  const openClient = (row: KnownClient) => {
    setKnown(row)
    client.open(row.id)
  }

  // Nothing loads while an Owner's zone change left it without a principal (RequirePrincipal shows why).
  const tenantEnabled = useTenantQueriesEnabled()
  const { data, isLoading, isError, isFetching, isPlaceholderData } = useCobranzas(
    { search, status: filter, sort, ...scope, paymentMethod: paymentMethod || undefined, page, pageSize: PAGE_SIZE },
    tenantEnabled,
  )
  const { data: stats } = useCobranzasStats({ ...scope, paymentMethod: paymentMethod || undefined }, tenantEnabled)
  const shown = useShownView({ filter, sort, scope, paymentMethod, page }, isPlaceholderData)
  // «Pólizas vencidas» has pages of its own.
  const lastPage = tab === 'cuotas' && !isPlaceholderData ? data?.totalPages : undefined
  useLastPage(page, lastPage, next => setFilters({ page: next }))

  const rows = data?.data ?? []
  const total = data?.total ?? 0
  const totalPages = data?.totalPages ?? 1
  const rangeStart = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const rangeEnd = Math.min(page * PAGE_SIZE, total)

  return (
    <PageContainer>
      <PageHeader
        title="Cobranzas"
        icon={Wallet}
        description="Seguimiento de la deuda de tu cartera. Identificá a quién contactar y resolvé los pagos pendientes."
        actions={<SectionScopeFilter value={scope} onChange={setScope} />}
      >
        <AskAssistantButton
          question="Analizá la deuda vencida: por productor, por antigüedad y quiénes deben más."
          label="Analizar la deuda"
          className="mt-3"
        />
      </PageHeader>

      {tenantEnabled && (
        <Group gap="xs" mb="md">
          <PaymentMethodFilter
            value={paymentMethod}
            options={stats?.paymentMethods ?? []}
            onChange={value => setFilters({ paymentMethod: value })}
          />
          <TextInput
            size="sm"
            placeholder="Buscar nombre, DNI, email, patente…"
            value={searchInput}
            onChange={e => handleSearch(e.currentTarget.value)}
            leftSection={<Search className="size-4" />}
            rightSectionPointerEvents="all"
            rightSection={
              isFetching && !isLoading && searchInput ? (
                <Loader size={14} />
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
            className="min-w-[240px] flex-1 sm:max-w-sm"
          />
        </Group>
      )}

      <RequirePrincipal showFilter={false}>
        <Tabs value={tab} onChange={v => v && setTab(v as CobranzasTab)} mb="md">
          <TabsList>
            <Tabs.Tab value="cuotas">Cuotas</Tabs.Tab>
            <Tabs.Tab value="vencidas" data-help="cobranzas-vencidas">
              Pólizas vencidas
            </Tabs.Tab>
          </TabsList>
        </Tabs>

        <Crossfade swapKey={tab}>
          {tab === 'vencidas' ? (
            <ExpiredPoliciesTab
              scope={{ ...scope, paymentMethod: paymentMethod || undefined }}
              search={search}
              onSelectClient={openClient}
            />
          ) : (
            <>
              <KpiRow stats={stats} />

              <Group justify="space-between" gap="sm" mb="md">
                <SegmentedControl
                  size="sm"
                  value={filter}
                  onChange={value => setFilters({ filter: value as CobranzaEstadoFilter })}
                  // The four do not fit in a phone's row: two and two.
                  className="w-full max-sm:grid max-sm:grid-cols-2 max-sm:gap-1 sm:w-auto"
                  classNames={{ control: 'max-sm:before:hidden' }}
                  data={FILTERS.map(option => ({
                    value: option.value,
                    label: (
                      <Group gap={6} justify="center" wrap="nowrap">
                        <span>{option.label}</span>
                        <Badge
                          variant={filter === option.value ? 'light' : 'default'}
                          size="sm"
                          radius="sm"
                          tt="none"
                          className="shrink-0 font-mono tabular-nums"
                        >
                          {filterCount(stats, option.value)}
                        </Badge>
                      </Group>
                    ),
                  }))}
                />
                <CobranzasSortSelect value={sort} onChange={value => setFilters({ sort: value })} />
              </Group>

              <Crossfade swapKey={listState({ isLoading, isError, isEmpty: rows.length === 0 })}>
                {isError ? (
                  <PanelState kind="error" title="No se pudo cargar la cartera de cobranzas." />
                ) : isLoading ? (
                  <PanelState kind="loading" skeleton="rows" />
                ) : rows.length === 0 ? (
                  <PanelState
                    kind="empty"
                    icon={CheckCircle2}
                    title={
                      search
                        ? 'No se encontraron asegurados con deuda para esa búsqueda.'
                        : paymentMethod
                          ? `No hay cuotas en este estado con ${paymentMethod}.`
                          : 'No hay cuotas en este estado. Tu cartera está al día.'
                    }
                  />
                ) : (
                  <Crossfade swapKey={shown.key}>
                    <Paper withBorder radius="md" className="overflow-hidden">
                      <Table.ScrollContainer minWidth={640} className="table-fold">
                        <Table fz={13} verticalSpacing={8} horizontalSpacing="xs" highlightOnHover>
                          <Table.Thead className="bg-secondary/40">
                            <Table.Tr className={COBRANZAS_HEAD_ROW}>
                              <Table.Th pl="md">Asegurado</Table.Th>
                              <Table.Th className="hidden lg:table-cell">Pólizas</Table.Th>
                              <Table.Th>Estado de deuda</Table.Th>
                              <Table.Th ta="right">Monto</Table.Th>
                              <Table.Th pr="md" ta="right">
                                Contacto
                              </Table.Th>
                            </Table.Tr>
                          </Table.Thead>
                          <Table.Tbody
                            className={isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}
                          >
                            {rows.map(row => (
                              <CobranzaRow key={row.id} client={row} onSelect={() => openClient(row)} />
                            ))}
                          </Table.Tbody>
                        </Table>
                      </Table.ScrollContainer>
                    </Paper>
                  </Crossfade>
                )}

                {!isLoading && !isError && total > 0 && (
                  <CobranzasPager
                    page={page}
                    totalPages={totalPages}
                    onPage={next => setFilters({ page: next })}
                    summary={
                      <>
                        Mostrando{' '}
                        <span className="font-mono text-ink-3 tabular-nums">
                          {rangeStart}–{rangeEnd}
                        </span>{' '}
                        de <span className="font-mono text-ink-3 tabular-nums">{total}</span>{' '}
                        {total === 1 ? 'asegurado' : 'asegurados'}
                      </>
                    }
                  />
                )}
              </Crossfade>
            </>
          )}
        </Crossfade>
      </RequirePrincipal>

      <AseguradoSheet
        clientId={client.id}
        known={known?.id === client.id ? known : undefined}
        onClose={client.close}
        defaultTab={tab === 'vencidas' ? 'polizas' : 'pagos'}
      />
    </PageContainer>
  )
}
