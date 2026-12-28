'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Bell, ReceiptText, Search, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import {
  Badge,
  Button,
  Checkbox,
  Group,
  Modal,
  Paper,
  Select,
  Text,
  TextInput,
  ThemeIcon,
  UnstyledButton,
} from '@mantine/core'
import { cn } from '@/lib/utils'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import {
  MATTER_LABELS,
  MATTER_STATUS_LABELS,
  type MatterCategory,
  type MatterStatus,
  type NovedadItem,
} from '@/types/api/novedades'
import { novedadesService } from '@/services/novedades.service'
import { useAuth } from '../context/auth-context'
import { formatDate } from '../lib/asegurados-ui'
import { useNovedades } from '../hooks/use-novedades'
import { useNovedadesStats } from '../hooks/use-novedades-stats'
import { useNovedadesActions } from '../hooks/use-novedades-actions'
import { ScopeFilter } from './scope-filter'
import { SectionScopeFilter } from './section-scope-filter'
import { RequirePrincipal } from './require-principal'
import { useScopeFilterState } from '../hooks/use-scope-filter-state'
import { useTenantQueriesEnabled } from '../hooks/use-tenant-queries'
import { useRole } from '../hooks/use-role'
import { SiniestroSheet } from './siniestro-sheet'
import { AseguradoSheet } from './asegurado-sheet'
import { BlockedClaimBadge } from './blocked-claim-badge'
import { inboxConversationHref } from '../lib/open-chat'
import { Crossfade, listState } from './crossfade'
import { useRecordPrefetch } from '../hooks/use-record-prefetch'
import { useShownView } from '../hooks/use-shown-view'
import { PageContainer, PageHeader, PanelState, StatStrip } from './panel-ui'

const categories = Object.keys(MATTER_LABELS) as MatterCategory[]

/** The «all matters» option of the category filter, which the state keeps as ''. */
const ALL_CATEGORIES = 'all-categories'
const CATEGORY_OPTIONS = categories.map(key => ({ value: key, label: MATTER_LABELS[key] }))
const CATEGORY_FILTER_OPTIONS = [{ value: ALL_CATEGORIES, label: 'Todos los asuntos' }, ...CATEGORY_OPTIONS]
const STATUS_OPTIONS = Object.entries(MATTER_STATUS_LABELS).map(([value, label]) => ({ value, label }))
const STATUS_FILTER_OPTIONS = [
  { value: 'actionable', label: 'Por atender' },
  { value: 'all', label: 'Todos los estados' },
  ...STATUS_OPTIONS,
]

export function NovedadesView() {
  const [confirmClear, setConfirmClear] = useState(false)
  const router = useRouter()
  const { token } = useAuth()
  const visitStarted = useRef(false)
  const [previousVisit, setPreviousVisit] = useState<string | null>(null)
  const [sinceVisit, setSinceVisit] = useState(false)
  const [category, setCategory] = useState<MatterCategory | ''>('')
  const [paymentProof, setPaymentProof] = useState(false)
  const [status, setStatus] = useState<MatterStatus | 'actionable' | 'all'>('actionable')
  const [pageNumber, setPageNumber] = useState(1)
  const [selectedSiniestroId, setSelectedSiniestroId] = useState<number | null>(null)
  const [selectedClientId, setSelectedClientId] = useState<number | null>(null)
  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput, 350)
  // Opens on the office line for a SuperAdmin; see useScopeFilterState.
  const [scope, setScope] = useScopeFilterState()
  // An Owner moves between principals: the per-user "since my last visit" mark would mix them, so it has none.
  const { isOwner } = useRole()
  const tenantEnabled = useTenantQueriesEnabled()
  const {
    data: page,
    isLoading,
    isError,
    isPlaceholderData,
  } = useNovedades(
    {
      category: category || undefined,
      paymentProof: paymentProof || undefined,
      status: status === 'actionable' || status === 'all' ? undefined : status,
      actionable: status === 'actionable',
      since: sinceVisit ? (previousVisit ?? undefined) : undefined,
      search,
      ...scope,
      page: pageNumber,
      pageSize: 20,
    },
    tenantEnabled,
  )
  const { data: stats } = useNovedadesStats(scope, tenantEnabled)
  const shown = useShownView({ category, paymentProof, status, sinceVisit, scope, page: pageNumber }, isPlaceholderData)
  const { markRead, updateMatter, clearAll } = useNovedadesActions()
  const prefetch = useRecordPrefetch()

  useEffect(() => {
    if (!token || !tenantEnabled || isOwner || visitStarted.current) return
    visitStarted.current = true
    void novedadesService
      .visit(token)
      .then(result => setPreviousVisit(result.previousVisitAt))
      .catch(() => {
        toast.error('No se pudo registrar la visita. Podés seguir viendo todos los asuntos.')
      })
  }, [token, tenantEnabled, isOwner])

  const handleOpen = (matter: NovedadItem) => {
    if (!matter.readAt) markRead(matter)
    // A Triunfo outage has nothing to open: the notice says it all and resolves itself when it ends.
    if (matter.type === 'triunfo') return
    if (matter.type === 'siniestro') setSelectedSiniestroId(matter.refId)
    else if (matter.type === 'plan') router.push('/admin/facturacion')
    else if (matter.type === 'handoff' || matter.type === 'baja_poliza')
      router.push(inboxConversationHref(matter.refId))
    else router.push(`/admin/solicitudes?kind=${matter.type === 'lead' ? 'lead' : 'cotizacion'}&id=${matter.refId}`)
  }
  /** What `handleOpen` opens, unless it is a chat: reading it would mark it as read. */
  const prefetchMatter = ({ type, refId }: NovedadItem) => {
    if (type === 'siniestro') return prefetch.siniestro(refId)
    if (type === 'lead') return prefetch.solicitud('lead', refId)
    if (type === 'solicitud') return prefetch.solicitud('cotizacion', refId)
    return {}
  }
  // The last matter of the last page was resolved: the page is gone, back to the one before.
  if (page && !isPlaceholderData && pageNumber > Math.max(1, page.totalPages)) {
    setPageNumber(Math.max(1, page.totalPages))
  }
  const loading = isLoading || (isPlaceholderData && !page?.data.length)
  const resetPage = () => setPageNumber(1)

  const runClearAll = () =>
    clearAll.mutate(undefined, {
      onSuccess: result => {
        setConfirmClear(false)
        setPageNumber(1)
        toast.success(`${result.clearedCount} novedades limpiadas`)
      },
      onError: () => toast.error('No se pudieron limpiar las novedades. Intentá nuevamente.'),
    })

  return (
    <PageContainer width="wide">
      <PageHeader
        title="Asuntos pendientes"
        icon={Bell}
        description="Lo que necesita atención del equipo. Leer una conversación no resuelve el asunto."
        actions={
          <>
            {/* An Owner's Zona › Principal › Productor; the office keeps its filter in the list's toolbar. */}
            {isOwner && (
              <SectionScopeFilter
                value={scope}
                onChange={value => {
                  setScope(value)
                  resetPage()
                }}
              />
            )}
            {tenantEnabled && (
              <Button
                variant="default"
                color="red"
                c="red"
                onClick={() => setConfirmClear(true)}
                leftSection={<Trash2 className="size-4" />}
              >
                Limpiar todas
              </Button>
            )}
          </>
        }
      />
      <RequirePrincipal showFilter={false}>
        <PaymentProofsCard
          count={stats?.actionablePaymentProofs}
          active={paymentProof}
          onToggle={() => {
            setPaymentProof(!paymentProof)
            setCategory('')
            setStatus('actionable')
            resetPage()
          }}
        />
        <StatStrip
          className="mb-4"
          stats={categories.map(key => ({
            key,
            label: MATTER_LABELS[key],
            value: stats?.actionableByCategory[key] ?? '—',
            hint: 'por atender',
            active: category === key,
            onClick: () => {
              setCategory(category === key ? '' : key)
              setPaymentProof(false)
              setStatus('actionable')
              resetPage()
            },
          }))}
        />
        <Paper withBorder radius="md" className="overflow-hidden">
          <Group gap="xs" p="sm" className="border-b border-line-2">
            <Select
              aria-label="Filtrar por asunto"
              size="sm"
              w={180}
              data={CATEGORY_FILTER_OPTIONS}
              allowDeselect={false}
              value={category || ALL_CATEGORIES}
              onChange={value => {
                setCategory(!value || value === ALL_CATEGORIES ? '' : (value as MatterCategory))
                setPaymentProof(false)
                resetPage()
              }}
            />
            <Select
              aria-label="Filtrar por estado"
              size="sm"
              w={180}
              data={STATUS_FILTER_OPTIONS}
              allowDeselect={false}
              value={status}
              onChange={value => {
                if (!value) return
                setStatus(value as typeof status)
                resetPage()
              }}
            />
            {!isOwner && (
              <ScopeFilter
                value={scope}
                onChange={value => {
                  setScope(value)
                  resetPage()
                }}
                className="!h-9"
              />
            )}
            {!isOwner && (
              <Checkbox
                size="xs"
                label="Desde mi última visita"
                checked={sinceVisit}
                disabled={!previousVisit}
                onChange={e => {
                  setSinceVisit(e.currentTarget.checked)
                  resetPage()
                }}
              />
            )}
            <TextInput
              size="sm"
              value={searchInput}
              onChange={e => {
                setSearchInput(e.target.value)
                resetPage()
              }}
              placeholder="Buscar cliente, teléfono o motivo"
              leftSection={<Search className="size-4" />}
              className="w-full sm:ml-auto sm:w-72"
            />
          </Group>
          <Crossfade swapKey={listState({ isLoading: loading, isError, isEmpty: !page?.data.length })}>
            {isError ? (
              <PanelState kind="error" bare title="No se pudieron cargar los asuntos." />
            ) : loading ? (
              <PanelState kind="loading" skeleton="rows" title="Cargando asuntos…" />
            ) : !page?.data.length ? (
              <PanelState kind="empty" bare title="No hay asuntos que coincidan con estos filtros." />
            ) : (
              <Crossfade swapKey={shown.key}>
                <ul className={cn('divide-y divide-line-2 transition-opacity', isPlaceholderData && 'opacity-60')}>
                  {page.data.map(matter => (
                    <li
                      key={matter.id}
                      className={cn('flex flex-wrap items-start gap-4 px-4 py-3', !matter.readAt && 'bg-ember-soft/25')}
                    >
                      <div className="min-w-0 flex-1 basis-64">
                        <UnstyledButton
                          onClick={() => handleOpen(matter)}
                          {...prefetchMatter(matter)}
                          className="text-left text-[14px] font-semibold text-ink hover:text-ember-2"
                        >
                          {!matter.readAt && (
                            <span className="mr-2 inline-block size-2 rounded-full bg-ember-2" aria-label="No leído" />
                          )}
                          {matter.title}
                        </UnstyledButton>
                        {(matter.blockedClaimReason || matter.paymentProofAt) && (
                          <Group gap={6} mt={6}>
                            {matter.blockedClaimReason && <BlockedClaimBadge reason={matter.blockedClaimReason} />}
                            {matter.paymentProofAt && <PaymentProofBadge at={matter.paymentProofAt} />}
                          </Group>
                        )}
                        <Text
                          size="sm"
                          c="dimmed"
                          mt={4}
                          maw={672}
                          lineClamp={3}
                          className="break-words whitespace-pre-wrap"
                        >
                          {matter.body ||
                            'Pidió atención de un asesor. Revisar la conversación para precisar el motivo.'}
                        </Text>
                        <Group gap="sm" mt={8} className="text-[11.5px] text-muted-foreground">
                          <span>
                            Recibido:{' '}
                            <span className="font-mono tabular-nums">
                              {formatDate(matter.createdAt)} ·{' '}
                              {new Date(matter.createdAt).toLocaleTimeString('es-AR', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </span>
                          {matter.client && (
                            <UnstyledButton
                              onClick={() => setSelectedClientId(matter.client!.id)}
                              {...prefetch.client(matter.client.id)}
                              className="text-[11.5px] text-muted-foreground hover:text-ember-2"
                            >
                              DNI <span className="font-mono tabular-nums">{matter.client.dni}</span>
                            </UnstyledButton>
                          )}
                          {matter.status === 'resolved' && (
                            <Text span size="xs" c="green" fw={500}>
                              Resuelto
                            </Text>
                          )}
                        </Group>
                      </div>
                      <Group gap="xs">
                        <Select
                          aria-label={`Categoría de ${matter.title}`}
                          size="xs"
                          w={150}
                          data={CATEGORY_OPTIONS}
                          allowDeselect={false}
                          value={matter.category}
                          onChange={value => value && updateMatter(matter, { category: value as MatterCategory })}
                        />
                        <Select
                          data-help="asunto-estado"
                          aria-label={`Estado de ${matter.title}`}
                          size="xs"
                          w={130}
                          data={STATUS_OPTIONS}
                          allowDeselect={false}
                          value={matter.status}
                          onChange={value => value && updateMatter(matter, { status: value as MatterStatus })}
                        />
                        {matter.type !== 'triunfo' && (
                          <Button
                            size="xs"
                            variant="default"
                            onClick={() => handleOpen(matter)}
                            {...prefetchMatter(matter)}
                          >
                            {matter.type === 'handoff' || matter.type === 'baja_poliza'
                              ? 'Ver chat'
                              : matter.type === 'plan'
                                ? 'Ver facturación'
                                : 'Ver detalle'}
                          </Button>
                        )}
                      </Group>
                    </li>
                  ))}
                </ul>
              </Crossfade>
            )}
          </Crossfade>
          <Group justify="space-between" gap="xs" p="sm" className="border-t border-line-2">
            <Text size="xs" c="dimmed">
              <span className="font-mono tabular-nums">{page?.total ?? 0}</span> asuntos · Página{' '}
              <span className="font-mono tabular-nums">{page?.page ?? 1}</span> de{' '}
              <span className="font-mono tabular-nums">{page?.totalPages ?? 1}</span>
            </Text>
            <Group gap="xs">
              <Button
                size="xs"
                variant="default"
                disabled={pageNumber === 1 || isPlaceholderData}
                onClick={() => setPageNumber(n => n - 1)}
              >
                Anterior
              </Button>
              <Button
                size="xs"
                variant="default"
                disabled={!page || pageNumber >= page.totalPages || isPlaceholderData}
                onClick={() => setPageNumber(n => n + 1)}
              >
                Siguiente
              </Button>
            </Group>
          </Group>
        </Paper>
      </RequirePrincipal>
      <Modal
        opened={confirmClear}
        onClose={() => {
          if (!clearAll.isPending) setConfirmClear(false)
        }}
        closeOnClickOutside={!clearAll.isPending}
        closeOnEscape={!clearAll.isPending}
        withCloseButton={false}
        centered
        title={<Text fw={600}>¿Limpiar todas las novedades?</Text>}
      >
        <Text size="sm" c="dimmed">
          Se quitarán todas las novedades a las que tenés acceso, incluidas las de otras páginas, estados y filtros. Los
          chats, clientes, pólizas, siniestros y solicitudes se conservan, con sus estados actuales. Esta acción no se
          puede deshacer desde el panel. Las nuevas novedades seguirán apareciendo normalmente.
        </Text>
        <Group justify="flex-end" gap="xs" mt="lg">
          <Button variant="default" onClick={() => setConfirmClear(false)} disabled={clearAll.isPending}>
            Cancelar
          </Button>
          <Button color="red" onClick={runClearAll} loading={clearAll.isPending}>
            Sí, limpiar todas
          </Button>
        </Group>
      </Modal>
      <SiniestroSheet siniestroId={selectedSiniestroId} onClose={() => setSelectedSiniestroId(null)} />
      <AseguradoSheet clientId={selectedClientId} onClose={() => setSelectedClientId(null)} />
    </PageContainer>
  )
}

/**
 * Receipts the customers sent, on top of the list: a transfer is applied only
 * once the office passes it on to the insurer (a payment link or QR applies
 * itself), so they get their own counter and filter whatever matter they are in.
 */
function PaymentProofsCard({
  count,
  active,
  onToggle,
}: {
  count: number | undefined
  active: boolean
  onToggle: () => void
}) {
  const pending = (count ?? 0) > 0
  return (
    <UnstyledButton
      data-help="novedades-comprobantes"
      aria-pressed={active}
      onClick={onToggle}
      className={cn(
        'mb-3 flex w-full flex-wrap items-center gap-4 rounded-md border px-4 py-3 text-left transition-colors',
        active
          ? 'border-ember-ring bg-ember-soft'
          : pending
            ? 'border-amber/40 bg-amber/10 hover:border-amber/60'
            : 'border-line-2 bg-card hover:bg-secondary/60',
      )}
    >
      <ThemeIcon variant="light" color={pending ? 'yellow' : 'gray'} size={32} radius="sm">
        <ReceiptText className="size-4" />
      </ThemeIcon>
      <span className="min-w-0 flex-1 basis-60">
        <Text fz={14} fw={600}>
          Comprobantes de pago recibidos
        </Text>
        <Text size="xs" c="dimmed" mt={2}>
          Los pagos por transferencia se acreditan cuando se los pasás a la compañía; los de link o QR se acreditan
          solos. {active ? 'Tocá de nuevo para ver todos los asuntos.' : 'Tocá para ver solo estos.'}
        </Text>
      </span>
      <span className="text-right">
        <Text ff="monospace" fz={24} fw={600} lh={1.1} className="tabular-nums">
          {count ?? '—'}
        </Text>
        <Text size="xs" c="dimmed">
          por atender
        </Text>
      </span>
    </UnstyledButton>
  )
}

function PaymentProofBadge({ at }: { at: string }) {
  const when = new Date(at)
  return (
    <Badge
      title={`Último comprobante: ${formatDate(at)} ${when.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}`}
      variant="light"
      color="yellow"
      size="sm"
      radius="sm"
      tt="none"
      fw={500}
      leftSection={<ReceiptText className="size-3 shrink-0" aria-hidden />}
      className="shrink-0"
    >
      Comprobante de pago · pasarlo a la compañía
    </Badge>
  )
}
