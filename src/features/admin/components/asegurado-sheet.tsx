'use client'

import { useState, type ReactNode } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  Briefcase,
  Calendar,
  CheckCircle2,
  CreditCard,
  FileText,
  Mail,
  MapPin,
  Phone,
  Shield,
  User,
  XCircle,
  type LucideIcon,
} from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { WhatsAppIcon } from '@/components/ui/brand-icons'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import type { AdminClientDetail, AdminCuota, AdminPolizaDetail } from '@/types/api/clients'
import type { CobranzaNextInstallment } from '@/types/api/cobranzas'
import { useAdminClient } from '../hooks/use-admin-client'
import { usePanelBrand } from '../hooks/use-panel-brand'
import {
  buildCobranzaWhatsappUrl,
  clientProducers,
  formatCurrency,
  formatDate,
  initials,
  overdueLabel,
  policyName,
  polizaStatus,
  producerCodeLabel,
  RiskIcon,
} from '../lib/asegurados-ui'
import { ContactPhoneCell } from './asegurado-contact-phone'
import { AseguradoDocumentosTab } from './asegurado-documentos'
import { PolizaStatusBadge } from './poliza-status-badge'
import { useAssistantRecord } from '../context/assistant-context'
import { AskAssistantButton } from './assistant-launcher'

type SheetTab = 'polizas' | 'pagos' | 'documentos'

interface AseguradoSheetProps {
  clientId: number | null
  onClose: () => void
  defaultTab?: SheetTab
}

interface DebtSummary {
  totalDeuda: number
  overdueCount: number
  rejectedCount: number
  pendingCount: number
}

// Negative-amount cuotas are insurer credits/adjustments, not debt — excluded from the owed total.
function debtAmount(amount: string): number {
  return Math.max(0, parseFloat(amount))
}

function computeDebt(polizas: AdminPolizaDetail[]): DebtSummary {
  const cuotas = polizas.flatMap(p => p.installments)
  return {
    totalDeuda: cuotas.filter(c => c.status !== 'paid').reduce((s, c) => s + debtAmount(c.amount), 0),
    overdueCount: cuotas.filter(c => c.status === 'overdue').length,
    rejectedCount: cuotas.filter(c => c.status === 'rejected').length,
    pendingCount: cuotas.filter(c => c.status === 'pending').length,
  }
}

function isDue(c: AdminCuota): boolean {
  return c.status === 'overdue' || c.status === 'rejected'
}

const CUOTA_RANK: Record<AdminCuota['status'], number> = { overdue: 0, rejected: 0, pending: 1, paid: 2 }

/** Overdue and rejected cuotas first, then pending, then paid; each group in cuota order. */
function cuotasDueFirst(cuotas: AdminCuota[]): AdminCuota[] {
  return [...cuotas].sort((a, b) => CUOTA_RANK[a.status] - CUOTA_RANK[b.status] || a.number - b.number)
}

/** Policies with an overdue or rejected cuota first, keeping the API's order otherwise. */
function policiesDueFirst(polizas: AdminPolizaDetail[]): AdminPolizaDetail[] {
  const rank = (p: AdminPolizaDetail) => (p.installments.some(isDue) ? 0 : 1)
  return [...polizas].sort((a, b) => rank(a) - rank(b))
}

function dueCountLabel(overdue: number, rejected: number): string {
  const parts: string[] = []
  if (overdue > 0) parts.push(`${overdue} ${overdue === 1 ? 'vencida' : 'vencidas'}`)
  if (rejected > 0) parts.push(`${rejected} ${rejected === 1 ? 'rechazada' : 'rechazadas'}`)
  return parts.join(' · ')
}

function whatsappLink(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  return `https://wa.me/${digits}`
}

function debtorWhatsappUrl(client: AdminClientDetail, signature: string): string {
  const debt = computeDebt(client.policies)
  if (!client.phone) return ''
  if (debt.totalDeuda <= 0) return whatsappLink(client.phone)
  const cuotas = client.policies.flatMap(p => p.installments)
  const dueDebt = cuotas
    .filter(c => c.status === 'overdue' || c.status === 'rejected')
    .reduce((s, c) => s + debtAmount(c.amount), 0)
  return buildCobranzaWhatsappUrl(client.phone, {
    firstName: client.firstName,
    signature,
    dueDebt: dueDebt.toFixed(2),
    overdueCount: debt.overdueCount,
    rejectedCount: debt.rejectedCount,
    nextInstallment: nextPendingCuota(cuotas),
  })
}

/** The pending cuota that falls due first (one without a date last), as the API gives it in Cobranzas. */
function nextPendingCuota(cuotas: AdminCuota[]): CobranzaNextInstallment | null {
  const payable = cuotas.filter(c => c.status === 'pending' && parseFloat(c.amount) > 0)
  if (payable.length === 0) return null
  const next = payable.reduce((first, c) => {
    if (!first.dueDate) return c
    if (!c.dueDate) return first
    return c.dueDate < first.dueDate ? c : first
  })
  return { amount: next.amount, dueDate: next.dueDate }
}

interface ContactButtonProps {
  label: string
  href: string
  accent?: boolean
  external?: boolean
  children: ReactNode
}

function ContactButton({ label, href, accent, external, children }: ContactButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          asChild
          size="icon"
          variant="outline"
          className={`size-10 rounded-full transition-colors ${
            accent
              ? 'border-ember-ring text-ember-2 hover:border-ember-2/50 hover:bg-ember-soft'
              : 'border-line-2 text-ink-3 hover:border-ember-ring hover:bg-ember-soft hover:text-ember-2'
          }`}
        >
          <a href={href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
            {children}
            <span className="sr-only">{label}</span>
          </a>
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

function PolizaCard({ poliza, showProducer }: { poliza: AdminPolizaDetail; showProducer: boolean }) {
  const status = polizaStatus(poliza)
  const paidCount = poliza.installments.filter(c => c.status === 'paid').length
  const overdueCount = poliza.installments.filter(c => c.status === 'overdue').length
  const rejectedCount = poliza.installments.filter(c => c.status === 'rejected').length
  const dueCuotas = poliza.installments.filter(isDue)
  const nextCuota = poliza.installments.find(c => c.status === 'pending' || c.status === 'overdue')

  return (
    <div className="overflow-hidden rounded-xl border border-line-2 bg-card">
      <div className="flex items-start justify-between gap-3 p-4 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-ember-ring bg-ember-soft text-ember-2">
            <RiskIcon type={poliza.riskType} className="size-4.5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-semibold text-ink">{policyName(poliza)}</span>
              <span className="text-[11px] text-muted-foreground">#{poliza.certificateNumber}</span>
            </div>
            <div className="text-[11px] capitalize text-muted-foreground">{poliza.company}</div>
          </div>
        </div>
        <PolizaStatusBadge status={status} />
      </div>

      {poliza.vehicle && (
        <div className="mx-4 mb-3 flex items-start justify-between gap-3 rounded-lg bg-secondary/50 px-3.5 py-3">
          <div className="min-w-0">
            <div className="text-[13.5px] font-medium text-ink">
              {[poliza.vehicle.brand, poliza.vehicle.model].filter(Boolean).join(' ') || 'Vehículo'}
              {poliza.vehicle.year ? ` (${poliza.vehicle.year})` : ''}
            </div>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[11.5px] text-muted-foreground">
              {poliza.vehicle.coverage && <span>Cobertura {poliza.vehicle.coverage}</span>}
              {poliza.vehicle.sumInsured && <span>Suma asegurada {formatCurrency(poliza.vehicle.sumInsured)}</span>}
            </div>
          </div>
          {poliza.vehicle.licensePlate && (
            <span className="shrink-0 rounded-md border border-line-strong/40 bg-ink px-2.5 py-1 font-mono text-[12px] font-bold tracking-widest text-paper">
              {poliza.vehicle.licensePlate}
            </span>
          )}
        </div>
      )}

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 px-4">
        <div className="col-span-2 min-w-0">
          <dt className="text-[10.5px] uppercase tracking-[0.1em] text-muted-foreground">Vigencia</dt>
          <dd className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12.5px] text-ink-3">
            <span>{formatDate(poliza.validFrom)}</span>
            <ArrowRight className="size-3 shrink-0 text-muted-foreground" />
            <span>{formatDate(poliza.validTo)}</span>
          </dd>
        </div>
        {poliza.premium && (
          <div className="min-w-0">
            <dt className="text-[10.5px] uppercase tracking-[0.1em] text-muted-foreground">Premio</dt>
            <dd className="mt-0.5 text-[12.5px] font-medium text-ink">{formatCurrency(poliza.premium)}</dd>
          </div>
        )}
        {poliza.paymentMethod && (
          <div className="min-w-0">
            <dt className="text-[10.5px] uppercase tracking-[0.1em] text-muted-foreground">Forma de pago</dt>
            <dd className="mt-0.5 break-words text-[12.5px] text-ink-3">{poliza.paymentMethod}</dd>
          </div>
        )}
        {showProducer && poliza.producerCode && (
          <div className="col-span-2 min-w-0">
            <dt className="text-[10.5px] uppercase tracking-[0.1em] text-muted-foreground">Productor</dt>
            <dd className="mt-0.5 break-words text-[12.5px] text-ink-3">{producerCodeLabel(poliza.producerCode)}</dd>
          </div>
        )}
      </dl>

      {poliza.installments.length > 0 && (
        <div className="mt-3 border-t border-line-2 bg-secondary/30 px-4 py-3">
          <div className="mb-2 flex items-center justify-between">
            <div className="text-[10.5px] uppercase tracking-[0.1em] text-muted-foreground">Cuotas</div>
            <span className="text-[11.5px] font-medium text-ink-3">
              {paidCount}/{poliza.installments.length} pagas
            </span>
          </div>
          {dueCuotas.length > 0 && (
            <div className="mb-2.5 rounded-lg border border-destructive/25 bg-destructive/5 px-3 py-2">
              <div className="flex items-center gap-1 text-[11.5px] font-semibold text-destructive">
                <AlertTriangle className="size-3.5" />
                {dueCountLabel(overdueCount, rejectedCount)}
              </div>
              <ul className="mt-1 space-y-0.5">
                {cuotasDueFirst(dueCuotas).map(c => (
                  <li key={c.id} className="flex items-center justify-between gap-3 text-[11.5px] text-ink-3">
                    <span>
                      Cuota #{c.number} · {cuotaStatusLabel(c.status)}
                      {c.dueDate ? ` · vto. ${formatDate(c.dueDate)}` : ''}
                    </span>
                    <span className="font-medium text-ink">{formatCurrency(c.amount)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="flex flex-wrap gap-1.5">
            {poliza.installments.map(c => (
              <div
                key={c.id}
                className="flex items-center gap-1 rounded-md border border-line-2 bg-background px-2 py-1"
              >
                {c.status === 'paid' && <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400" />}
                {c.status === 'overdue' && <XCircle className="size-3.5 text-destructive" />}
                {c.status === 'rejected' && <Ban className="size-3.5 text-destructive" />}
                {c.status === 'pending' && <Calendar className="size-3.5 text-muted-foreground" />}
                <span className="text-[11px] text-ink-3">#{c.number}</span>
                {c.dueDate && <span className="text-[10.5px] text-muted-foreground">{formatDate(c.dueDate)}</span>}
              </div>
            ))}
          </div>
          {dueCuotas.length > 0 ? null : nextCuota ? (
            <div className="mt-2 text-[11.5px] text-muted-foreground">
              Próxima cuota: <span className="font-medium text-ink">{formatCurrency(nextCuota.amount)}</span>
              {nextCuota.dueDate ? ` — ${formatDate(nextCuota.dueDate)}` : ''}
            </div>
          ) : (
            <div className="mt-2 flex items-center gap-1 text-[11.5px] text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="size-3.5" />
              Todas las cuotas pagadas
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function cuotaStatusIcon(status: AdminCuota['status']) {
  if (status === 'paid') return <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
  if (status === 'overdue') return <XCircle className="size-4 text-destructive" />
  if (status === 'rejected') return <Ban className="size-4 text-destructive" />
  return <Calendar className="size-4 text-muted-foreground" />
}

function cuotaStatusLabel(status: AdminCuota['status']): string {
  if (status === 'paid') return 'Pagada'
  if (status === 'overdue') return 'Vencida'
  if (status === 'rejected') return 'Rechazada'
  return 'Pendiente'
}

function cuotaRowClass(status: AdminCuota['status']): string {
  if (status === 'overdue' || status === 'rejected') return 'border-l-destructive/50 bg-destructive/5'
  if (status === 'paid') return 'border-l-emerald-300/50 bg-emerald-50/30 dark:bg-emerald-950/10'
  return 'border-l-line-2 bg-transparent'
}

function PolizaPagosCard({ poliza }: { poliza: AdminPolizaDetail }) {
  const allCuotas = poliza.installments
  const overdueCount = allCuotas.filter(c => c.status === 'overdue').length
  const rejectedCount = allCuotas.filter(c => c.status === 'rejected').length
  const paidCount = allCuotas.filter(c => c.status === 'paid').length
  const totalDeuda = allCuotas.filter(c => c.status !== 'paid').reduce((s, c) => s + debtAmount(c.amount), 0)

  if (allCuotas.length === 0) return null

  return (
    <div className="overflow-hidden rounded-xl border border-line-2">
      <div className="flex items-center gap-2.5 border-b border-line-2 bg-secondary/40 px-4 py-3">
        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-ember-ring bg-ember-soft text-ember-2">
          <RiskIcon type={poliza.riskType} className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="text-[13px] font-semibold text-ink">{policyName(poliza)}</span>
            <span className="text-[11px] text-muted-foreground">#{poliza.certificateNumber}</span>
          </div>
          {poliza.vehicle?.licensePlate && (
            <span className="font-mono text-[11px] text-muted-foreground">{poliza.vehicle.licensePlate}</span>
          )}
        </div>
        <div className="text-right">
          <div className="text-[11px] text-muted-foreground">
            {paidCount}/{allCuotas.length} pagas
          </div>
          {totalDeuda > 0 && (
            <div className="text-[12px] font-semibold text-destructive">{formatCurrency(totalDeuda.toFixed(2))}</div>
          )}
        </div>
      </div>

      <div className="divide-y divide-line-2/60">
        {cuotasDueFirst(allCuotas).map(cuota => (
          <div
            key={cuota.id}
            className={`flex items-center gap-3 border-l-2 px-4 py-2.5 ${cuotaRowClass(cuota.status)}`}
          >
            {cuotaStatusIcon(cuota.status)}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-[12.5px] font-medium text-ink">Cuota #{cuota.number}</span>
                <span className="text-[11px] text-muted-foreground">{cuotaStatusLabel(cuota.status)}</span>
              </div>
              {cuota.dueDate && (
                <div className="text-[11px] text-muted-foreground">
                  Vto. {formatDate(cuota.dueDate)}
                  {cuota.status === 'overdue' && overdueLabel(cuota.dueDate) && (
                    <span className="font-medium text-destructive"> · vencida {overdueLabel(cuota.dueDate)}</span>
                  )}
                </div>
              )}
            </div>
            <div className="text-[13px] font-semibold text-ink">{formatCurrency(cuota.amount)}</div>
          </div>
        ))}
      </div>

      {(overdueCount > 0 || rejectedCount > 0) && (
        <div className="flex flex-wrap gap-2 border-t border-line-2 bg-secondary/20 px-4 py-2.5">
          {overdueCount > 0 && (
            <div className="flex items-center gap-1 text-[11.5px] font-medium text-destructive">
              <AlertTriangle className="size-3.5" />
              {overdueCount} {overdueCount === 1 ? 'vencida' : 'vencidas'}
            </div>
          )}
          {rejectedCount > 0 && (
            <div className="flex items-center gap-1 text-[11.5px] font-medium text-destructive">
              <Ban className="size-3.5" />
              {rejectedCount} {rejectedCount === 1 ? 'rechazada' : 'rechazadas'}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function PagosTab({ client }: { client: AdminClientDetail }) {
  const { signature } = usePanelBrand()
  const polizas = client.policies
  const allCuotas = polizas.flatMap(p => p.installments)
  const totalDeuda = allCuotas.filter(c => c.status !== 'paid').reduce((s, c) => s + debtAmount(c.amount), 0)
  const overdueCount = allCuotas.filter(c => c.status === 'overdue').length
  const rejectedCount = allCuotas.filter(c => c.status === 'rejected').length
  const pendingCount = allCuotas.filter(c => c.status === 'pending').length
  const paidCount = allCuotas.filter(c => c.status === 'paid').length
  const polizasConCuotas = policiesDueFirst(polizas.filter(p => p.installments.length > 0))
  const hasUnpaid = overdueCount + rejectedCount + pendingCount > 0

  return (
    <div className="space-y-4 pb-6">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { label: 'Pagas', value: paidCount, cls: 'border-line-2 bg-card text-ink' },
          {
            label: 'Pendientes',
            value: pendingCount,
            cls:
              pendingCount > 0
                ? 'border-amber/30 bg-amber/5 text-amber-700 dark:text-amber'
                : 'border-line-2 bg-card text-ink',
          },
          {
            label: 'Vencidas',
            value: overdueCount,
            cls:
              overdueCount > 0
                ? 'border-destructive/25 bg-destructive/5 text-destructive'
                : 'border-line-2 bg-card text-ink',
          },
          {
            label: 'Rechazadas',
            value: rejectedCount,
            cls:
              rejectedCount > 0
                ? 'border-destructive/25 bg-destructive/5 text-destructive'
                : 'border-line-2 bg-card text-ink',
          },
        ].map(item => (
          <div key={item.label} className={`rounded-lg border p-3 text-center ${item.cls}`}>
            <div className="font-display text-[20px] font-semibold leading-none">{item.value}</div>
            <div className="mt-1 text-[11px] text-muted-foreground">{item.label}</div>
          </div>
        ))}
      </div>

      {hasUnpaid ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3">
          <div className="flex items-center gap-3">
            <CreditCard className="size-5 shrink-0 text-destructive" />
            <div>
              <div className="text-[10.5px] uppercase tracking-[0.1em] text-muted-foreground">
                {totalDeuda > 0 ? 'Deuda total pendiente' : 'Cuotas impagas'}
              </div>
              <div className="text-[18px] font-semibold text-destructive">
                {totalDeuda > 0
                  ? formatCurrency(totalDeuda.toFixed(2))
                  : `${overdueCount + rejectedCount + pendingCount} sin pagar`}
              </div>
            </div>
          </div>
          {client.phone && (
            <Button
              asChild
              size="sm"
              className="h-8 gap-1.5 bg-[#25D366] px-3 text-[12.5px] text-white hover:bg-[#1faa52]"
            >
              <a href={debtorWhatsappUrl(client, signature)} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon className="size-4" />
                Recordar por WhatsApp
              </a>
            </Button>
          )}
        </div>
      ) : allCuotas.length > 0 ? (
        <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 dark:border-emerald-900/40 dark:bg-emerald-950/20">
          <CheckCircle2 className="size-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
          <div className="text-[13px] font-medium text-emerald-700 dark:text-emerald-400">Todas las cuotas al día</div>
        </div>
      ) : null}

      {polizasConCuotas.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
            <CreditCard className="size-5" />
          </div>
          <p className="text-[14px] text-muted-foreground">No hay cuotas registradas para este asegurado.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {polizasConCuotas.map(p => (
            <PolizaPagosCard key={p.id} poliza={p} />
          ))}
        </div>
      )}
    </div>
  )
}

interface InfoCellProps {
  icon: LucideIcon
  label: string
  value: string
  className?: string
}

function InfoCell({ icon: Icon, label, value, className }: InfoCellProps) {
  return (
    <div className={`flex items-center gap-3 ${className ?? ''}`}>
      <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-card text-muted-foreground ring-1 ring-line-2">
        <Icon className="size-4" />
      </div>
      <div className="min-w-0">
        <div className="text-[10px] font-medium uppercase tracking-[0.14em] text-faint">{label}</div>
        <div className="truncate text-[13.5px] text-ink-3" title={value}>
          {value}
        </div>
      </div>
    </div>
  )
}

export function AseguradoSheet({ clientId, onClose, defaultTab = 'polizas' }: AseguradoSheetProps) {
  const { data: client, isLoading } = useAdminClient(clientId)
  useAssistantRecord(clientId !== null ? { kind: 'asegurado', id: clientId } : null)
  const { signature } = usePanelBrand()
  const [tab, setTab] = useState<SheetTab>(defaultTab)
  const vigentesCount = client?.policies.filter(p => p.validTo && new Date(p.validTo) >= new Date()).length
  const debt = client ? computeDebt(client.policies) : null
  const producers = client ? clientProducers(client) : []

  return (
    <Dialog
      open={clientId !== null}
      onOpenChange={open => {
        if (!open) {
          setTab(defaultTab)
          onClose()
        }
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        className="flex max-h-[88vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl"
      >
        {isLoading ? (
          <div className="flex flex-col gap-5 p-6">
            <div className="flex items-center gap-4">
              <Skeleton className="size-16 rounded-full" />
              <div className="space-y-2">
                <DialogTitle className="sr-only">Cargando asegurado</DialogTitle>
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-4 w-28" />
              </div>
            </div>
            <Skeleton className="h-px w-full" />
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-28 w-full rounded-xl" />
            ))}
          </div>
        ) : client ? (
          <>
            {/* ── Header (fixed) ──────────────────────────────────────────── */}
            <div className="border-b border-line-2 px-6 pb-5 pt-6">
              <div className="flex items-start justify-between gap-4 pr-8">
                <div className="flex min-w-0 items-center gap-4">
                  <Avatar className="size-16 shrink-0">
                    <AvatarFallback className="bg-ember-soft text-2xl font-semibold text-ember-2">
                      {initials(client.firstName, client.lastName)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <DialogTitle className="font-display text-[22px] leading-tight tracking-tight text-ink">
                      {client.firstName} {client.lastName}
                    </DialogTitle>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <span className="text-[13px] text-muted-foreground">DNI {client.dni}</span>
                      {vigentesCount !== undefined && vigentesCount > 0 && (
                        <Badge
                          variant="secondary"
                          className="h-5 bg-emerald-50 px-2 text-[11px] text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400"
                        >
                          {vigentesCount} {vigentesCount === 1 ? 'vigente' : 'vigentes'}
                        </Badge>
                      )}
                      {debt && debt.totalDeuda > 0 && (
                        <Badge
                          variant="secondary"
                          className="h-5 gap-1 bg-destructive/10 px-2 text-[11px] font-medium text-destructive"
                        >
                          <CreditCard className="size-3" />
                          Debe {formatCurrency(debt.totalDeuda.toFixed(2))}
                        </Badge>
                      )}
                      {debt && debt.overdueCount + debt.rejectedCount > 0 && (
                        <button
                          type="button"
                          data-help="asegurado-cuotas-vencidas"
                          onClick={() => setTab('pagos')}
                          title="Ver las cuotas en Pagos"
                          className="inline-flex h-5 items-center gap-1 rounded-md border border-destructive/40 bg-destructive/10 px-2 text-[11px] font-semibold text-destructive transition-colors hover:bg-destructive/20"
                        >
                          <AlertTriangle className="size-3" />
                          {dueCountLabel(debt.overdueCount, debt.rejectedCount)}
                        </button>
                      )}
                    </div>
                    <AskAssistantButton
                      question="Resumime este asegurado: pólizas, lo que debe y sus siniestros."
                      label="Resumir con el asistente"
                      className="mt-2.5"
                    />
                  </div>
                </div>

                <TooltipProvider delayDuration={150}>
                  <div className="flex shrink-0 items-center gap-2">
                    {client.phone && (
                      <ContactButton
                        label={debt && debt.totalDeuda > 0 ? 'Recordar pago por WhatsApp' : 'WhatsApp'}
                        href={debtorWhatsappUrl(client, signature)}
                        accent
                        external
                      >
                        <WhatsAppIcon className="size-[18px]" />
                      </ContactButton>
                    )}
                    {client.phone && (
                      <ContactButton label="Llamar" href={`tel:${client.phone}`}>
                        <Phone className="size-4" />
                      </ContactButton>
                    )}
                    {client.email && (
                      <ContactButton label="Enviar email" href={`mailto:${client.email}`}>
                        <Mail className="size-4" />
                      </ContactButton>
                    )}
                  </div>
                </TooltipProvider>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-x-8 gap-y-3.5 rounded-xl border border-line-2 bg-secondary/30 px-5 py-4 sm:grid-cols-2">
                <InfoCell icon={Mail} label="Email" value={client.email ?? '—'} />
                <InfoCell icon={MapPin} label="Ciudad" value={client.city ?? '—'} />
                {client.contactPhone === undefined ? (
                  // An API without contact phones: `phone` is Triunfo's.
                  <InfoCell icon={Phone} label="Teléfono" value={client.phone ?? '—'} />
                ) : (
                  <>
                    <InfoCell icon={Phone} label="Teléfono (Triunfo)" value={client.triunfoPhone ?? '—'} />
                    <ContactPhoneCell client={client} />
                    <p className="-mt-1 text-[11.5px] leading-snug text-muted-foreground sm:col-span-2">
                      Los avisos, recordatorios y chats salen al teléfono de contacto cuando está cargado. El de Triunfo
                      se actualiza desde Triunfo y no se puede cambiar acá.
                    </p>
                  </>
                )}
                <InfoCell icon={User} label="Cliente desde" value={formatDate(client.createdAt)} />
                {producers.length > 0 && (
                  <InfoCell
                    icon={Briefcase}
                    label={producers.length === 1 ? 'Productor' : 'Productores'}
                    value={producers.map(producerCodeLabel).join(', ')}
                    className="sm:col-span-2"
                  />
                )}
              </div>
            </div>

            {/* ── Tabs + scrollable body ──────────────────────────────────── */}
            <Tabs value={tab} onValueChange={v => setTab(v as SheetTab)} className="flex min-h-0 flex-1 flex-col">
              <TabsList className="mx-6 mt-4 grid h-9 shrink-0 grid-cols-3 rounded-lg border border-line-2 bg-secondary/50 p-0.5">
                <TabsTrigger
                  value="polizas"
                  className="h-8 gap-1.5 rounded-md text-[12.5px] data-[state=active]:bg-background data-[state=active]:text-ink data-[state=active]:shadow-sm"
                >
                  <Shield className="size-3.5 shrink-0" />
                  Pólizas
                </TabsTrigger>
                <TabsTrigger
                  value="pagos"
                  className="h-8 gap-1.5 rounded-md text-[12.5px] data-[state=active]:bg-background data-[state=active]:text-ink data-[state=active]:shadow-sm"
                >
                  <CreditCard className="size-3.5 shrink-0" />
                  Pagos
                </TabsTrigger>
                <TabsTrigger
                  data-help="asegurado-documentos"
                  value="documentos"
                  className="h-8 gap-1.5 rounded-md text-[12.5px] data-[state=active]:bg-background data-[state=active]:text-ink data-[state=active]:shadow-sm"
                >
                  <FileText className="size-3.5 shrink-0" />
                  Documentos
                </TabsTrigger>
              </TabsList>

              <div className="min-h-0 flex-1 overflow-y-auto">
                <TabsContent value="polizas" className="mt-0 px-6 pt-5">
                  {client.policies.length === 0 ? (
                    <div className="flex flex-col items-center gap-3 py-10 text-center">
                      <div className="flex size-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
                        <Shield className="size-5" />
                      </div>
                      <p className="text-[14px] text-muted-foreground">Este asegurado no tiene pólizas registradas.</p>
                    </div>
                  ) : (
                    <div className="space-y-3 pb-6">
                      {policiesDueFirst(client.policies).map(p => (
                        <PolizaCard key={p.id} poliza={p} showProducer={producers.length > 1} />
                      ))}
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="pagos" className="mt-0 px-6 pt-5">
                  <PagosTab client={client} />
                </TabsContent>

                <TabsContent value="documentos" className="mt-0 px-6 pt-5">
                  <AseguradoDocumentosTab client={client} />
                </TabsContent>
              </div>
            </Tabs>
          </>
        ) : (
          <div className="flex h-40 items-center justify-center">
            <DialogTitle className="sr-only">Detalle de asegurado</DialogTitle>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
