'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Bell, ReceiptText, Search, Trash2, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog'
import { Input } from '@/components/ui/input'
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
import { inboxConversationHref } from './inbox-view'

const categories = Object.keys(MATTER_LABELS) as MatterCategory[]
const selectClass = 'h-9 rounded-md border border-line-2 bg-card px-2 text-[12px] text-ink'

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
    isFetching,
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
  const { markRead, updateMatter, clearAll } = useNovedadesActions()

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
    if (!matter.readAt) markRead.mutate(matter.id, { onError: () => toast.error('No se pudo marcar como leído') })
    // A Triunfo outage has nothing to open: the notice says it all and resolves itself when it ends.
    if (matter.type === 'triunfo') return
    if (matter.type === 'siniestro') setSelectedSiniestroId(matter.refId)
    else if (matter.type === 'plan') router.push('/admin/facturacion')
    else if (matter.type === 'handoff' || matter.type === 'baja_poliza')
      router.push(inboxConversationHref(matter.refId))
    else router.push(`/admin/solicitudes?kind=${matter.type === 'lead' ? 'lead' : 'cotizacion'}&id=${matter.refId}`)
  }
  const changeMatter = (id: number, changes: { category?: MatterCategory; status?: MatterStatus }) => {
    updateMatter.mutate(
      { id, ...changes },
      {
        onError: () => toast.error('No se pudo actualizar el asunto'),
        onSuccess: () => {
          if (page?.data.length === 1 && pageNumber > 1) setPageNumber(n => n - 1)
        },
      },
    )
  }
  const resetPage = () => setPageNumber(1)

  return (
    <div className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8">
      <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-display text-[22px] tracking-tight text-ink">
            <Bell className="size-5 text-ember-2" />
            Asuntos pendientes
          </h1>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Lo que necesita atención del equipo. Leer una conversación no resuelve el asunto.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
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
            <Button variant="outline" className="text-destructive" onClick={() => setConfirmClear(true)}>
              <Trash2 className="size-4" /> Limpiar todas
            </Button>
          )}
        </div>
      </header>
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
        <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-6">
          {categories.map(key => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setCategory(category === key ? '' : key)
                setPaymentProof(false)
                setStatus('actionable')
                resetPage()
              }}
              className={cn(
                'rounded-xl border bg-card p-4 text-left transition-colors hover:border-ember/50',
                category === key ? 'border-ember bg-ember-soft' : 'border-line-2',
              )}
            >
              <span className="block text-[12px] text-muted-foreground">{MATTER_LABELS[key]}</span>
              <span className="mt-2 block text-2xl font-semibold tabular-nums text-ink">
                {stats?.actionableByCategory[key] ?? '—'}
              </span>
              <span className="text-[11px] text-muted-foreground">por atender</span>
            </button>
          ))}
        </div>
        <div className="overflow-hidden rounded-xl border border-line-2 bg-card">
          <div className="flex flex-wrap items-center gap-2 border-b border-line-2 p-3">
            <select
              aria-label="Filtrar por asunto"
              className={selectClass}
              value={category}
              onChange={e => {
                setCategory(e.target.value as MatterCategory | '')
                setPaymentProof(false)
                resetPage()
              }}
            >
              <option value="">Todos los asuntos</option>
              {categories.map(key => (
                <option key={key} value={key}>
                  {MATTER_LABELS[key]}
                </option>
              ))}
            </select>
            <select
              aria-label="Filtrar por estado"
              className={selectClass}
              value={status}
              onChange={e => {
                setStatus(e.target.value as typeof status)
                resetPage()
              }}
            >
              <option value="actionable">Por atender</option>
              <option value="all">Todos los estados</option>
              {Object.entries(MATTER_STATUS_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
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
              <label className="flex items-center gap-2 text-[12px] text-muted-foreground">
                <input
                  type="checkbox"
                  checked={sinceVisit}
                  disabled={!previousVisit}
                  onChange={e => {
                    setSinceVisit(e.target.checked)
                    resetPage()
                  }}
                />
                Desde mi última visita
              </label>
            )}
            <div className="relative sm:ml-auto sm:w-72">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchInput}
                onChange={e => {
                  setSearchInput(e.target.value)
                  resetPage()
                }}
                placeholder="Buscar cliente, teléfono o motivo"
                className="h-9 pl-8.5 text-[13px]"
              />
            </div>
          </div>
          {isError ? (
            <p role="alert" className="p-10 text-center text-destructive">
              No se pudieron cargar los asuntos.
            </p>
          ) : isLoading ? (
            <p className="p-10 text-center text-muted-foreground">Cargando asuntos…</p>
          ) : !page?.data.length ? (
            <p className="p-10 text-center text-muted-foreground">No hay asuntos que coincidan con estos filtros.</p>
          ) : (
            <ul className="divide-y divide-line">
              {page.data.map(matter => (
                <li
                  key={matter.id}
                  className={cn('flex flex-wrap items-start gap-4 p-4', !matter.readAt && 'bg-ember-soft/25')}
                >
                  <div className="min-w-0 flex-1 basis-64">
                    <button
                      type="button"
                      onClick={() => handleOpen(matter)}
                      className="text-left text-[14px] font-semibold text-ink hover:text-ember-2"
                    >
                      {!matter.readAt && (
                        <span className="mr-2 inline-block size-2 rounded-full bg-ember-2" aria-label="No leído" />
                      )}
                      {matter.title}
                    </button>
                    {(matter.blockedClaimReason || matter.paymentProofAt) && (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {matter.blockedClaimReason && <BlockedClaimBadge reason={matter.blockedClaimReason} />}
                        {matter.paymentProofAt && <PaymentProofBadge at={matter.paymentProofAt} />}
                      </div>
                    )}
                    <p className="mt-1 line-clamp-3 max-w-2xl whitespace-pre-wrap break-words text-[13px] text-muted-foreground">
                      {matter.body || 'Pidió atención de un asesor. Revisar la conversación para precisar el motivo.'}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                      <span>
                        Recibido: {formatDate(matter.createdAt)} ·{' '}
                        {new Date(matter.createdAt).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      {matter.client && (
                        <button
                          type="button"
                          onClick={() => setSelectedClientId(matter.client!.id)}
                          className="hover:text-ember-2"
                        >
                          DNI {matter.client.dni}
                        </button>
                      )}
                      {matter.status === 'resolved' && (
                        <span className="text-emerald-700 dark:text-emerald-400">Resuelto</span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Categoría de ${matter.title}`}
                      className={selectClass}
                      value={matter.category}
                      disabled={updateMatter.isPending}
                      onChange={e => changeMatter(matter.id, { category: e.target.value as MatterCategory })}
                    >
                      {categories.map(key => (
                        <option key={key} value={key}>
                          {MATTER_LABELS[key]}
                        </option>
                      ))}
                    </select>
                    <select
                      data-help="asunto-estado"
                      aria-label={`Estado de ${matter.title}`}
                      className={selectClass}
                      value={matter.status}
                      disabled={updateMatter.isPending}
                      onChange={e => changeMatter(matter.id, { status: e.target.value as MatterStatus })}
                    >
                      {Object.entries(MATTER_STATUS_LABELS).map(([key, label]) => (
                        <option key={key} value={key}>
                          {label}
                        </option>
                      ))}
                    </select>
                    {matter.type !== 'triunfo' && (
                      <Button size="sm" variant="outline" onClick={() => handleOpen(matter)}>
                        {matter.type === 'handoff' || matter.type === 'baja_poliza'
                          ? 'Ver chat'
                          : matter.type === 'plan'
                            ? 'Ver facturación'
                            : 'Ver detalle'}
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="flex items-center justify-between border-t border-line-2 p-3 text-[12px] text-muted-foreground">
            <span>
              {page?.total ?? 0} asuntos · Página {page?.page ?? 1} de {page?.totalPages ?? 1}
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={pageNumber === 1 || isFetching}
                onClick={() => setPageNumber(n => n - 1)}
              >
                Anterior
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={!page || pageNumber >= page.totalPages || isFetching}
                onClick={() => setPageNumber(n => n + 1)}
              >
                Siguiente
              </Button>
            </div>
          </div>
        </div>
      </RequirePrincipal>
      <AlertDialog
        open={confirmClear}
        onOpenChange={open => {
          if (!clearAll.isPending) setConfirmClear(open)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Limpiar todas las novedades?</AlertDialogTitle>
            <AlertDialogDescription>
              Se quitarán todas las novedades a las que tenés acceso, incluidas las de otras páginas, estados y filtros.
              Los chats, clientes, pólizas, siniestros y solicitudes se conservan, con sus estados actuales. Esta acción
              no se puede deshacer desde el panel. Las nuevas novedades seguirán apareciendo normalmente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={clearAll.isPending}>Cancelar</AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={clearAll.isPending}
              onClick={() =>
                clearAll.mutate(undefined, {
                  onSuccess: result => {
                    setConfirmClear(false)
                    setPageNumber(1)
                    toast.success(`${result.clearedCount} novedades limpiadas`)
                  },
                  onError: () => toast.error('No se pudieron limpiar las novedades. Intentá nuevamente.'),
                })
              }
            >
              {clearAll.isPending && <Loader2 className="size-4 animate-spin" />}
              Sí, limpiar todas
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <SiniestroSheet siniestroId={selectedSiniestroId} onClose={() => setSelectedSiniestroId(null)} />
      <AseguradoSheet clientId={selectedClientId} onClose={() => setSelectedClientId(null)} />
    </div>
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
    <button
      type="button"
      data-help="novedades-comprobantes"
      aria-pressed={active}
      onClick={onToggle}
      className={cn(
        'mb-3 flex w-full flex-wrap items-center gap-4 rounded-xl border p-4 text-left transition-colors',
        active
          ? 'border-ember bg-ember-soft'
          : pending
            ? 'border-amber/40 bg-amber/10 hover:border-amber/60'
            : 'border-line-2 bg-card hover:border-ember/50',
      )}
    >
      <span
        className={cn(
          'flex size-10 shrink-0 items-center justify-center rounded-lg',
          pending ? 'bg-amber/20 text-amber-700 dark:text-amber' : 'bg-secondary text-muted-foreground',
        )}
      >
        <ReceiptText className="size-5" />
      </span>
      <span className="min-w-0 flex-1 basis-60">
        <span className="block text-[14px] font-semibold text-ink">Comprobantes de pago recibidos</span>
        <span className="block text-[12px] text-muted-foreground">
          Los pagos por transferencia se acreditan cuando se los pasás a la compañía; los de link o QR se acreditan
          solos. {active ? 'Tocá de nuevo para ver todos los asuntos.' : 'Tocá para ver solo estos.'}
        </span>
      </span>
      <span className="text-right">
        <span className="block text-2xl font-semibold tabular-nums text-ink">{count ?? '—'}</span>
        <span className="text-[11px] text-muted-foreground">por atender</span>
      </span>
    </button>
  )
}

function PaymentProofBadge({ at }: { at: string }) {
  const when = new Date(at)
  return (
    <span
      title={`Último comprobante: ${formatDate(at)} ${when.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}`}
      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber/40 bg-amber/10 px-2 py-0.5 text-[11px] font-medium leading-4 text-amber-700 dark:text-amber"
    >
      <ReceiptText className="size-3 shrink-0" aria-hidden />
      Comprobante de pago · pasarlo a la compañía
    </span>
  )
}
