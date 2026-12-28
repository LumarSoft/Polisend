'use client'

import { useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { ChevronRight, ClipboardList, Globe, Phone, Search } from 'lucide-react'
import { Badge, Group, Paper, SegmentedControl, Select, Skeleton, Table, Text, TextInput } from '@mantine/core'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import type { SolicitudListItem, SolicitudKind, SolicitudStatus } from '@/types/api/solicitudes'
import { useSolicitudes } from '../hooks/use-solicitudes'
import { ScopeFilter } from './scope-filter'
import { SectionScopeFilter } from './section-scope-filter'
import { RequirePrincipal } from './require-principal'
import { useScopeFilterState } from '../hooks/use-scope-filter-state'
import { useTenantQueriesEnabled } from '../hooks/use-tenant-queries'
import { useRole } from '../hooks/use-role'
import { useRecordPrefetch } from '../hooks/use-record-prefetch'
import { openShared } from '../lib/shared-element'
import { SolicitudDialog } from './solicitud-dialog'
import { SolicitudIcon } from './solicitud-icon'
import { StatusPill } from './solicitud-status-pill'
import { PRODUCT_LABELS, productLabel, timeAgo } from '../lib/solicitudes-ui'
import { Crossfade, listState } from './crossfade'
import { useShownView } from '../hooks/use-shown-view'
import { PageContainer, PageHeader, PanelState } from './panel-ui'

type StatusTab = 'todas' | SolicitudStatus

const STATUS_TABS: { value: StatusTab; label: string }[] = [
  { value: 'todas', label: 'Todas' },
  { value: 'NEW', label: 'Nuevas' },
  { value: 'CONTACTED', label: 'Contactadas' },
  { value: 'CLOSED', label: 'Cerradas' },
]

/** The «all» option of the filters, which the state keeps as ''. */
const ALL = 'all'

const PRODUCT_OPTIONS = [
  { value: ALL, label: 'Todos los productos' },
  ...Object.entries(PRODUCT_LABELS).map(([value, label]) => ({ value, label })),
]

const KIND_OPTIONS = [
  { value: ALL, label: 'Todo origen' },
  { value: 'cotizacion', label: 'Cotización online' },
  { value: 'lead', label: 'Lead / asesor' },
]

function SolicitudTableRow({ item, onOpen }: { item: SolicitudListItem; onOpen: (i: SolicitudListItem) => void }) {
  const online = item.kind === 'cotizacion'
  const prefetch = useRecordPrefetch()
  return (
    <Table.Tr
      role="button"
      tabIndex={0}
      data-help="solicitud-fila"
      onClick={e => openShared(e.currentTarget, () => onOpen(item))}
      {...prefetch.solicitud(item.kind, item.id)}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          openShared(e.currentTarget, () => onOpen(item))
        }
      }}
      className="group cursor-pointer focus-visible:bg-secondary/40 focus-visible:outline-none"
    >
      {/* Solicitante */}
      <Table.Td pl="md">
        <Group gap="sm" wrap="nowrap">
          <SolicitudIcon kind={item.kind} />
          <div className="min-w-0">
            <Text size="sm" fw={600} truncate>
              {item.contactName}
            </Text>
            <Group gap={4} wrap="nowrap" mt={2} c="dimmed">
              <Phone className="size-3" />
              <Text size="xs" c="dimmed" className="font-mono tabular-nums">
                {item.phone}
              </Text>
            </Group>
          </div>
        </Group>
      </Table.Td>

      {/* Producto */}
      <Table.Td className="fold:order-1 fold:[--fold-indent:41px]">
        <Badge variant="light" color="gray" size="sm" radius="sm">
          {productLabel(item.productType)}
        </Badge>
      </Table.Td>

      {/* Detalle */}
      <Table.Td className="hidden max-w-[280px] md:table-cell fold:hidden">
        <Text size="sm" c="dimmed" lineClamp={1}>
          {item.summary ?? 'Solicitud de cotización'}
        </Text>
      </Table.Td>

      {/* Origen */}
      <Table.Td className="hidden lg:table-cell fold:hidden">
        <Group gap={6} wrap="nowrap" className="text-ink-3">
          {item.channel === 'WHATSAPP' ? <Phone className="size-3.5" /> : <Globe className="size-3.5" />}
          <Text size="sm">
            {item.channel ? (item.channel === 'WHATSAPP' ? 'WhatsApp' : 'Web') : online ? 'Online' : '—'}
          </Text>
        </Group>
      </Table.Td>

      {/* Recibido */}
      <Table.Td c="dimmed" className="hidden whitespace-nowrap sm:table-cell fold:order-1 fold:block fold:text-right">
        {timeAgo(item.createdAt)}
      </Table.Td>

      {/* Estado */}
      <Table.Td className="fold:text-right">
        <StatusPill status={item.status} />
      </Table.Td>

      <Table.Td w={32} pr="sm" className="fold:hidden">
        <ChevronRight className="size-4 text-faint transition-colors group-hover:text-muted-foreground" />
      </Table.Td>
    </Table.Tr>
  )
}

export function SolicitudesView() {
  const searchParams = useSearchParams()
  const linkedKind = searchParams.get('kind')
  const linkedId = Number(searchParams.get('id'))
  const [tab, setTab] = useState<StatusTab>('todas')
  const [productType, setProductType] = useState<string>('')
  const [kind, setKind] = useState<SolicitudKind | ''>('')
  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput, 350)
  // Opens on the office line for a SuperAdmin; see useScopeFilterState.
  const [scope, setScope] = useScopeFilterState()
  const [target, setTarget] = useState<{ kind: SolicitudKind; id: number } | null>(() =>
    (linkedKind === 'lead' || linkedKind === 'cotizacion') && Number.isInteger(linkedId) && linkedId > 0
      ? { kind: linkedKind, id: linkedId }
      : null,
  )

  const status = tab === 'todas' ? undefined : tab
  // Nothing loads while an Owner's zone change left it without a principal (RequirePrincipal shows why).
  const { isOwner } = useRole()
  const tenantEnabled = useTenantQueriesEnabled()
  const {
    data: page,
    isLoading,
    isError,
    isPlaceholderData,
  } = useSolicitudes(
    { status, productType: productType || undefined, kind: kind || undefined, search, ...scope, pageSize: 50 },
    tenantEnabled,
  )

  const shown = useShownView({ tab, productType, kind, scope }, isPlaceholderData)

  const items = page?.data ?? []
  const hasFilters = Boolean(search || productType || kind)

  return (
    <PageContainer width="wide">
      <PageHeader
        title="Solicitudes de cotización"
        icon={ClipboardList}
        description="Pedidos de la web y el bot — auto/moto, productos con asesor y planes fijos."
        actions={
          <>
            {tenantEnabled && !isLoading && !isError && (
              <Text size="sm" c="dimmed">
                <span className="font-mono tabular-nums">{page?.total ?? items.length}</span>{' '}
                {(page?.total ?? items.length) === 1 ? 'pedido' : 'pedidos'}
              </Text>
            )}
            {/* An Owner's Zona › Principal › Productor; the office keeps its filter in the list's toolbar. */}
            {isOwner && <SectionScopeFilter value={scope} onChange={setScope} />}
          </>
        }
      />

      <RequirePrincipal showFilter={false}>
        <Paper withBorder radius="md" className="overflow-hidden">
          {/* Toolbar: the tabs keep their width and the filters wrap below them when both do not fit in a row. */}
          <div className="flex flex-col gap-3 border-b border-line-2 p-3 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
            <SegmentedControl
              size="sm"
              value={tab}
              onChange={value => setTab(value as StatusTab)}
              data={STATUS_TABS}
              classNames={{ label: 'max-[359px]:px-1' }}
              className="lg:shrink-0"
            />

            <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap">
              <TextInput
                size="sm"
                value={searchInput}
                onChange={e => setSearchInput(e.target.value)}
                placeholder="Buscar por nombre, teléfono o email"
                leftSection={<Search className="size-4" />}
                className="sm:w-64"
              />
              <Select
                size="sm"
                value={productType || ALL}
                onChange={value => setProductType(!value || value === ALL ? '' : value)}
                data={PRODUCT_OPTIONS}
                allowDeselect={false}
                className="sm:w-48"
              />
              <Select
                size="sm"
                value={kind || ALL}
                onChange={value => setKind(!value || value === ALL ? '' : (value as SolicitudKind))}
                data={KIND_OPTIONS}
                allowDeselect={false}
                className="sm:w-44"
              />
              {!isOwner && <ScopeFilter value={scope} onChange={setScope} className="!h-9" />}
            </div>
          </div>

          {/* Table */}
          <Crossfade swapKey={listState({ isLoading, isError, isEmpty: items.length === 0 })}>
            {isError ? (
              <PanelState kind="error" bare title="No se pudieron cargar las solicitudes." />
            ) : !isLoading && items.length === 0 ? (
              <PanelState
                kind="empty"
                bare
                icon={ClipboardList}
                title={hasFilters ? 'No hay solicitudes para ese filtro.' : 'No hay solicitudes por ahora.'}
              />
            ) : (
              <Crossfade swapKey={shown.key}>
                <Table.ScrollContainer minWidth={640} className="table-fold">
                  <Table fz={13} verticalSpacing={8} horizontalSpacing="sm" highlightOnHover>
                    <Table.Thead className="bg-secondary/40">
                      <Table.Tr className="text-[11px] tracking-wide whitespace-nowrap text-muted-foreground uppercase [&>th]:font-medium">
                        <Table.Th pl="md">Solicitante</Table.Th>
                        <Table.Th>Producto</Table.Th>
                        <Table.Th className="hidden md:table-cell">Detalle</Table.Th>
                        <Table.Th className="hidden lg:table-cell">Origen</Table.Th>
                        <Table.Th className="hidden sm:table-cell">Recibido</Table.Th>
                        <Table.Th>Estado</Table.Th>
                        <Table.Th w={32} />
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody className={isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
                      {isLoading
                        ? Array.from({ length: 8 }).map((_, i) => (
                            <Table.Tr key={i}>
                              <Table.Td pl="md">
                                <Group gap="sm" wrap="nowrap">
                                  <Skeleton h={30} w={30} radius="sm" />
                                  <div className="space-y-1.5">
                                    <Skeleton h={14} w={128} radius="sm" />
                                    <Skeleton h={12} w={96} radius="sm" />
                                  </div>
                                </Group>
                              </Table.Td>
                              <Table.Td>
                                <Skeleton h={18} w={64} radius="sm" />
                              </Table.Td>
                              <Table.Td className="hidden md:table-cell">
                                <Skeleton h={14} w={160} radius="sm" />
                              </Table.Td>
                              <Table.Td className="hidden lg:table-cell">
                                <Skeleton h={14} w={80} radius="sm" />
                              </Table.Td>
                              <Table.Td className="hidden sm:table-cell">
                                <Skeleton h={14} w={64} radius="sm" />
                              </Table.Td>
                              <Table.Td>
                                <Skeleton h={18} w={64} radius="sm" />
                              </Table.Td>
                              <Table.Td />
                            </Table.Tr>
                          ))
                        : items.map(item => (
                            <SolicitudTableRow
                              key={`${item.kind}-${item.id}`}
                              item={item}
                              onOpen={i => setTarget({ kind: i.kind, id: i.id })}
                            />
                          ))}
                    </Table.Tbody>
                  </Table>
                </Table.ScrollContainer>
              </Crossfade>
            )}
          </Crossfade>
        </Paper>
      </RequirePrincipal>

      <SolicitudDialog
        target={target}
        known={items.find(item => item.kind === target?.kind && item.id === target.id)}
        onClose={() => setTarget(null)}
      />
    </PageContainer>
  )
}
