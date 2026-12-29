'use client'

import { useRef, useState, type ReactNode } from 'react'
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
import {
  ActionIcon,
  Alert,
  Avatar,
  Badge,
  Button,
  Group,
  Modal,
  Paper,
  SimpleGrid,
  Skeleton,
  Stack,
  Tabs,
  Text,
  ThemeIcon,
  Tooltip,
} from '@mantine/core'
import { WhatsAppIcon } from '@/components/ui/brand-icons'
import { cn } from '@/lib/utils'
import type { AdminClientDetail, AdminClientSummary, AdminCuota, AdminPolizaDetail } from '@/types/api/clients'
import type { CobranzaNextInstallment } from '@/types/api/cobranzas'
import { useAdminClient } from '../hooks/use-admin-client'
import { useLastPresent } from '../hooks/use-last-present'
import { usePanelBrand } from '../hooks/use-panel-brand'
import { useRecordDialog } from '../hooks/use-record-dialog'
import { useWhileOpen } from '../hooks/use-while-open'
import {
  buildCobranzaWhatsappUrl,
  clientProducers,
  formatCurrency,
  formatCalendarDay,
  formatDate,
  initials,
  overdueLabel,
  policyName,
  polizaStatus,
  producerCodeLabel,
  RiskIcon,
} from '../lib/asegurados-ui'
import { AseguradoDocumentosTab } from './asegurado-documentos'
import { PolizaStatusBadge } from './poliza-status-badge'
import { useAssistantRecord } from '../context/assistant-context'
import { AskAssistantButton } from './assistant-launcher'
import { Crossfade } from './crossfade'
import { PanelState, StatStrip } from './panel-ui'
import { TabPanels } from './tab-panels'
import { TabsList } from './tabs-list'

type SheetTab = 'polizas' | 'pagos' | 'documentos'

/** Who a list already says its client is. */
export type KnownClient = Pick<AdminClientSummary, 'id' | 'firstName' | 'lastName' | 'dni'>

interface AseguradoSheetProps {
  clientId: number | null
  /** The client as the list it opens from has them: the file's header shows it while the rest loads. */
  known?: KnownClient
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
    <Tooltip label={label} openDelay={150}>
      <ActionIcon
        component="a"
        href={href}
        {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
        variant={accent ? 'light' : 'default'}
        size="lg"
        radius="xl"
        aria-label={label}
      >
        {children}
      </ActionIcon>
    </Tooltip>
  )
}

/** The small uppercase caption over a value. */
function Caption({ children }: { children: ReactNode }) {
  return (
    <Text component="dt" fz={11} c="dimmed" tt="uppercase" lts="0.06em" fw={500}>
      {children}
    </Text>
  )
}

export function PolizaCard({ poliza, showProducer }: { poliza: AdminPolizaDetail; showProducer: boolean }) {
  const status = polizaStatus(poliza)
  const paidCount = poliza.installments.filter(c => c.status === 'paid').length
  const overdueCount = poliza.installments.filter(c => c.status === 'overdue').length
  const rejectedCount = poliza.installments.filter(c => c.status === 'rejected').length
  const dueCuotas = poliza.installments.filter(isDue)
  const nextCuota = poliza.installments.find(c => c.status === 'pending' || c.status === 'overdue')

  return (
    <Paper withBorder radius="md" className="overflow-hidden">
      <Group justify="space-between" align="flex-start" gap="sm" wrap="nowrap" p="md" pb="sm">
        <Group gap={10} wrap="nowrap">
          <ThemeIcon variant="light" size={32} radius="sm">
            <RiskIcon type={poliza.riskType} className="size-4" />
          </ThemeIcon>
          <div>
            <Group gap={8} wrap="nowrap">
              <Text fz={14} fw={600}>
                {policyName(poliza)}
              </Text>
              <Text size="xs" c="dimmed" className="font-mono tabular-nums">
                #{poliza.certificateNumber}
              </Text>
            </Group>
            <Text size="xs" c="dimmed" tt="capitalize">
              {poliza.company}
            </Text>
          </div>
        </Group>
        <PolizaStatusBadge status={status} />
      </Group>

      {poliza.vehicle && (
        <div className="mx-4 mb-3 flex items-start justify-between gap-3 rounded-md bg-secondary/50 px-3 py-2.5">
          <div className="min-w-0">
            <Text size="sm" fw={500}>
              {[poliza.vehicle.brand, poliza.vehicle.model].filter(Boolean).join(' ') || 'Vehículo'}
              {poliza.vehicle.year ? ` (${poliza.vehicle.year})` : ''}
            </Text>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[12px] text-muted-foreground">
              {poliza.vehicle.coverage && <span>Cobertura {poliza.vehicle.coverage}</span>}
              {poliza.vehicle.sumInsured && (
                <span>
                  Suma asegurada{' '}
                  <span className="font-mono tabular-nums">{formatCurrency(poliza.vehicle.sumInsured)}</span>
                </span>
              )}
            </div>
          </div>
          {poliza.vehicle.licensePlate && (
            <span className="shrink-0 rounded-sm border border-line-strong/40 bg-ink px-2 py-0.5 font-mono text-[12px] font-bold tracking-widest text-paper">
              {poliza.vehicle.licensePlate}
            </span>
          )}
        </div>
      )}

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 px-4">
        <div className="col-span-2 min-w-0">
          <Caption>Vigencia</Caption>
          <dd className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono text-[12.5px] text-ink-3 tabular-nums">
            <span>{formatCalendarDay(poliza.validFrom)}</span>
            <ArrowRight className="size-3 shrink-0 text-muted-foreground" />
            <span>{formatCalendarDay(poliza.validTo)}</span>
          </dd>
        </div>
        {poliza.premium && (
          <div className="min-w-0">
            <Caption>Premio</Caption>
            <dd className="mt-0.5 font-mono text-[12.5px] font-medium text-ink tabular-nums">
              {formatCurrency(poliza.premium)}
            </dd>
          </div>
        )}
        {poliza.paymentMethod && (
          <div className="min-w-0">
            <Caption>Forma de pago</Caption>
            <dd className="mt-0.5 text-[12.5px] break-words text-ink-3">{poliza.paymentMethod}</dd>
          </div>
        )}
        {showProducer && poliza.producerCode && (
          <div className="col-span-2 min-w-0">
            <Caption>Productor</Caption>
            <dd className="mt-0.5 text-[12.5px] break-words text-ink-3">{producerCodeLabel(poliza.producerCode)}</dd>
          </div>
        )}
      </dl>

      {poliza.installments.length > 0 && (
        <div className="mt-3 border-t border-line-2 bg-secondary/30 px-4 py-3">
          <Group justify="space-between" mb={8}>
            <Text fz={11} c="dimmed" tt="uppercase" lts="0.06em" fw={500}>
              Cuotas
            </Text>
            <Text size="xs" fw={500} className="text-ink-3">
              <span className="font-mono tabular-nums">
                {paidCount}/{poliza.installments.length}
              </span>{' '}
              pagas
            </Text>
          </Group>
          {dueCuotas.length > 0 && (
            <Alert
              variant="light"
              color="red"
              radius="md"
              role="note"
              p="xs"
              mb={10}
              icon={<AlertTriangle className="size-3.5" />}
              title={
                <Text fz={12} fw={600}>
                  {dueCountLabel(overdueCount, rejectedCount)}
                </Text>
              }
            >
              <ul className="space-y-0.5">
                {cuotasDueFirst(dueCuotas).map(c => (
                  <li key={c.id} className="flex items-center justify-between gap-3 text-[12px] text-ink-3">
                    <span>
                      Cuota #<span className="font-mono tabular-nums">{c.number}</span> · {cuotaStatusLabel(c.status)}
                      {c.dueDate ? (
                        <>
                          {' '}
                          · vto. <span className="font-mono tabular-nums">{formatCalendarDay(c.dueDate)}</span>
                        </>
                      ) : (
                        ''
                      )}
                    </span>
                    <span className="font-mono font-medium text-ink tabular-nums">{formatCurrency(c.amount)}</span>
                  </li>
                ))}
              </ul>
            </Alert>
          )}
          <div className="flex flex-wrap gap-1.5">
            {poliza.installments.map(c => (
              <div
                key={c.id}
                className="flex items-center gap-1 rounded-sm border border-line-2 bg-background px-2 py-1"
              >
                {c.status === 'paid' && <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400" />}
                {c.status === 'overdue' && <XCircle className="size-3.5 text-destructive" />}
                {c.status === 'rejected' && <Ban className="size-3.5 text-destructive" />}
                {c.status === 'pending' && <Calendar className="size-3.5 text-muted-foreground" />}
                <span className="font-mono text-[11px] text-ink-3 tabular-nums">#{c.number}</span>
                {c.dueDate && (
                  <span className="font-mono text-[10.5px] text-muted-foreground tabular-nums">
                    {formatCalendarDay(c.dueDate)}
                  </span>
                )}
              </div>
            ))}
          </div>
          {dueCuotas.length > 0 ? null : nextCuota ? (
            <Text size="xs" c="dimmed" mt={8}>
              Próxima cuota:{' '}
              <span className="font-mono font-medium text-ink tabular-nums">{formatCurrency(nextCuota.amount)}</span>
              {nextCuota.dueDate ? (
                <>
                  {' — '}
                  <span className="font-mono tabular-nums">{formatCalendarDay(nextCuota.dueDate)}</span>
                </>
              ) : (
                ''
              )}
            </Text>
          ) : (
            <Group gap={4} mt={8} className="text-[12px] text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="size-3.5" />
              Todas las cuotas pagadas
            </Group>
          )}
        </div>
      )}
    </Paper>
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
    <Paper withBorder radius="md" className="overflow-hidden">
      <Group gap={10} wrap="nowrap" px="md" py="sm" className="border-b border-line-2 bg-secondary/40">
        <ThemeIcon variant="light" size={28} radius="sm">
          <RiskIcon type={poliza.riskType} className="size-4" />
        </ThemeIcon>
        <div className="min-w-0 flex-1">
          <Group gap={6} wrap="nowrap">
            <Text fz={13} fw={600}>
              {policyName(poliza)}
            </Text>
            <Text size="xs" c="dimmed" className="font-mono tabular-nums">
              #{poliza.certificateNumber}
            </Text>
          </Group>
          {poliza.vehicle?.licensePlate && (
            <Text size="xs" c="dimmed" ff="monospace">
              {poliza.vehicle.licensePlate}
            </Text>
          )}
        </div>
        <div className="text-right">
          <Text size="xs" c="dimmed">
            <span className="font-mono tabular-nums">
              {paidCount}/{allCuotas.length}
            </span>{' '}
            pagas
          </Text>
          {totalDeuda > 0 && (
            <Text fz={12} fw={600} c="red" className="font-mono tabular-nums">
              {formatCurrency(totalDeuda.toFixed(2))}
            </Text>
          )}
        </div>
      </Group>

      <div className="divide-y divide-line-2/60">
        {cuotasDueFirst(allCuotas).map(cuota => (
          <div key={cuota.id} className={`flex items-center gap-3 border-l-2 px-4 py-2 ${cuotaRowClass(cuota.status)}`}>
            {cuotaStatusIcon(cuota.status)}
            <div className="min-w-0 flex-1">
              <Group gap={8} wrap="nowrap">
                <Text fz={13} fw={500}>
                  Cuota #<span className="font-mono tabular-nums">{cuota.number}</span>
                </Text>
                <Text size="xs" c="dimmed">
                  {cuotaStatusLabel(cuota.status)}
                </Text>
              </Group>
              {cuota.dueDate && (
                <Text size="xs" c="dimmed">
                  Vto. <span className="font-mono tabular-nums">{formatCalendarDay(cuota.dueDate)}</span>
                  {cuota.status === 'overdue' && overdueLabel(cuota.dueDate) && (
                    <span className="font-medium text-destructive"> · vencida {overdueLabel(cuota.dueDate)}</span>
                  )}
                </Text>
              )}
            </div>
            <Text fz={13} fw={600} className="font-mono tabular-nums">
              {formatCurrency(cuota.amount)}
            </Text>
          </div>
        ))}
      </div>

      {(overdueCount > 0 || rejectedCount > 0) && (
        <Group gap="xs" px="md" py={8} className="border-t border-line-2 bg-secondary/20">
          {overdueCount > 0 && (
            <Group gap={4} className="text-[12px] font-medium text-destructive">
              <AlertTriangle className="size-3.5" />
              <span className="font-mono tabular-nums">{overdueCount}</span>{' '}
              {overdueCount === 1 ? 'vencida' : 'vencidas'}
            </Group>
          )}
          {rejectedCount > 0 && (
            <Group gap={4} className="text-[12px] font-medium text-destructive">
              <Ban className="size-3.5" />
              <span className="font-mono tabular-nums">{rejectedCount}</span>{' '}
              {rejectedCount === 1 ? 'rechazada' : 'rechazadas'}
            </Group>
          )}
        </Group>
      )}
    </Paper>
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
    <Stack gap="md" pb="lg">
      <StatStrip
        stats={[
          { key: 'pagas', label: 'Pagas', value: paidCount, icon: CheckCircle2, color: 'green' },
          {
            key: 'pendientes',
            label: 'Pendientes',
            value: pendingCount,
            icon: Calendar,
            color: pendingCount > 0 ? 'yellow' : 'gray',
          },
          {
            key: 'vencidas',
            label: 'Vencidas',
            value: overdueCount,
            icon: XCircle,
            color: overdueCount > 0 ? 'red' : 'gray',
          },
          {
            key: 'rechazadas',
            label: 'Rechazadas',
            value: rejectedCount,
            icon: Ban,
            color: rejectedCount > 0 ? 'red' : 'gray',
          },
        ]}
      />

      {hasUnpaid ? (
        <Alert variant="light" color="red" radius="md" role="note" icon={<CreditCard className="size-5" />}>
          <Group justify="space-between" gap="sm">
            <div>
              <Text fz={11} c="dimmed" tt="uppercase" lts="0.06em" fw={500}>
                {totalDeuda > 0 ? 'Deuda total pendiente' : 'Cuotas impagas'}
              </Text>
              <Text fz={18} fw={600} c="red" className="font-mono tabular-nums">
                {totalDeuda > 0
                  ? formatCurrency(totalDeuda.toFixed(2))
                  : `${overdueCount + rejectedCount + pendingCount} sin pagar`}
              </Text>
            </div>
            {client.phone && (
              <Button
                component="a"
                href={debtorWhatsappUrl(client, signature)}
                target="_blank"
                rel="noopener noreferrer"
                size="xs"
                color="green"
                leftSection={<WhatsAppIcon className="size-4" />}
              >
                Recordar por WhatsApp
              </Button>
            )}
          </Group>
        </Alert>
      ) : allCuotas.length > 0 ? (
        <Alert
          variant="light"
          color="green"
          radius="md"
          role="note"
          icon={<CheckCircle2 className="size-5" />}
          title={
            <Text fz={13} fw={500}>
              Todas las cuotas al día
            </Text>
          }
        />
      ) : null}

      {polizasConCuotas.length === 0 ? (
        <PanelState kind="empty" icon={CreditCard} title="No hay cuotas registradas para este asegurado." bare />
      ) : (
        <Stack gap="sm">
          {polizasConCuotas.map(p => (
            <PolizaPagosCard key={p.id} poliza={p} />
          ))}
        </Stack>
      )}
    </Stack>
  )
}

interface InfoCellProps {
  icon: LucideIcon
  label: string
  /** Undefined while it loads. */
  value: string | undefined
  className?: string
}

function InfoCell({ icon: Icon, label, value, className }: InfoCellProps) {
  return (
    <Group gap="sm" wrap="nowrap" className={className}>
      <ThemeIcon variant="default" size={30} radius="sm" c="dimmed">
        <Icon className="size-4" />
      </ThemeIcon>
      <div className="min-w-0">
        <Text fz={11} c="dimmed" tt="uppercase" lts="0.06em" fw={500}>
          {label}
        </Text>
        {value === undefined ? (
          <Skeleton h={14} w={128} my={4} />
        ) : (
          <Text size="sm" truncate className={cn('text-ink-3', ARRIVES)} title={value}>
            {value}
          </Text>
        )}
      </div>
    </Group>
  )
}

/** A value that arrived after the rest of the record: it fades in, so the header it joins does not blink. */
const ARRIVES = 'animate-in fade-in-0 duration-200 motion-reduce:animate-none'

/** Keeps the room of the contact buttons, so the name does not break in two when they arrive. */
const CONTACT_PLACES = ['whatsapp', 'phone', 'email']

const ASK_SUMMARY = 'Resumime este asegurado: pólizas, lo que debe y sus siniestros.'

/** The counts under the name, with the size a phone needs. */
const PHONE_BADGE = 'touch:h-[26px] touch:px-2 touch:text-[12.5px]'

/** Who the client is and the way out: on a phone, the only part that stays in place. */
function PhoneBar({ known }: { known: KnownClient }) {
  return (
    <div className="flex shrink-0 items-center gap-3 border-b border-line-2 py-2.5 pr-2 pl-4">
      <Avatar size={44} radius="xl" color="violet" variant="light" data-shared="mark" className="shrink-0">
        <span className="text-[16px] font-semibold">{initials(known.firstName, known.lastName)}</span>
      </Avatar>
      <div className="min-w-0 flex-1">
        <Text component="h2" fz={17} fw={600} lh={1.2} lts="-0.01em" data-shared="name" className="w-fit">
          {known.firstName} {known.lastName}
        </Text>
        <Text fz={13} c="dimmed" mt={2}>
          DNI <span className="font-mono tabular-nums">{known.dni}</span>
        </Text>
      </div>
      <Modal.CloseButton size={44} iconSize={22} ml={0} />
    </div>
  )
}

interface RecordHeaderProps {
  known: KnownClient
  client: AdminClientDetail | undefined
  onOpenPayments: () => void
}

/** How the client is doing: policies in force and what they owe. */
function StandingBadges({ client, onOpenPayments }: Omit<RecordHeaderProps, 'known'>) {
  if (!client) return null
  const vigentesCount = client.policies.filter(p => p.validTo && new Date(p.validTo) >= new Date()).length
  const debt = computeDebt(client.policies)
  return (
    <>
      {vigentesCount > 0 && (
        <Badge variant="light" color="green" size="sm" radius="sm" tt="none" className={cn(ARRIVES, PHONE_BADGE)}>
          <span className="font-mono tabular-nums">{vigentesCount}</span> {vigentesCount === 1 ? 'vigente' : 'vigentes'}
        </Badge>
      )}
      {debt.totalDeuda > 0 && (
        <Badge
          variant="light"
          color="red"
          size="sm"
          radius="sm"
          tt="none"
          leftSection={<CreditCard className="size-3" />}
          className={cn(ARRIVES, PHONE_BADGE)}
        >
          Debe <span className="font-mono tabular-nums">{formatCurrency(debt.totalDeuda.toFixed(2))}</span>
        </Badge>
      )}
      {debt.overdueCount + debt.rejectedCount > 0 && (
        <Button
          type="button"
          data-help="asegurado-cuotas-vencidas"
          onClick={onOpenPayments}
          title="Ver las cuotas en Pagos"
          size="compact-xs"
          variant="light"
          color="red"
          leftSection={<AlertTriangle className="size-3" />}
          className={cn(ARRIVES, PHONE_BADGE)}
        >
          {dueCountLabel(debt.overdueCount, debt.rejectedCount)}
        </Button>
      )}
    </>
  )
}

/** The ways to reach the client that there are. */
function useContacts(client: AdminClientDetail | undefined) {
  const { signature } = usePanelBrand()
  if (!client) return []
  const owes = computeDebt(client.policies).totalDeuda > 0
  return [
    client.phone && {
      key: 'whatsapp',
      name: 'WhatsApp',
      label: owes ? 'Recordar pago por WhatsApp' : 'WhatsApp',
      href: debtorWhatsappUrl(client, signature),
      icon: WhatsAppIcon,
      accent: true,
    },
    client.phone && { key: 'phone', name: 'Llamar', label: 'Llamar', href: `tel:${client.phone}`, icon: Phone },
    client.email && { key: 'email', name: 'Email', label: 'Enviar email', href: `mailto:${client.email}`, icon: Mail },
  ].filter(contact => !!contact)
}

/** Under the bar of a phone, and going up with the rest: how the client is doing, how to reach them and their data. */
function PhoneHeader({ client, onOpenPayments }: Omit<RecordHeaderProps, 'known'>) {
  const contacts = useContacts(client)
  const producers = client ? clientProducers(client) : []

  return (
    <div className="space-y-3 px-4 py-3">
      <div className="flex min-h-[26px] flex-wrap gap-2">
        <StandingBadges client={client} onOpenPayments={onOpenPayments} />
      </div>
      <div className="flex gap-2 *:flex-1">
        {!client && CONTACT_PLACES.map(place => <Skeleton key={place} h={44} radius="md" />)}
        {contacts.map(({ key, name, label, href, icon: Icon, accent }) => (
          <Button
            key={key}
            component="a"
            href={href}
            {...(accent ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            variant={accent ? 'light' : 'default'}
            h={44}
            px={6}
            fz={14}
            leftSection={<Icon className="size-[18px] max-[359px]:hidden" />}
            aria-label={label}
          >
            {name}
          </Button>
        ))}
      </div>
      <AskAssistantButton
        question={ASK_SUMMARY}
        label="Resumir con el asistente"
        className="h-[44px] w-full justify-center text-[14px]"
      />
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-md border border-line-2 bg-secondary/30 px-4 py-3">
        <PhoneFact label="Teléfono" value={client && (client.phone ?? '—')} />
        <PhoneFact label="Ciudad" value={client && (client.city ?? '—')} />
        <PhoneFact label="Email" value={client && (client.email ?? '—')} wide />
        <PhoneFact label="Cliente desde" value={client && formatDate(client.createdAt)} />
        {producers.length > 0 && (
          <PhoneFact
            label={producers.length === 1 ? 'Productor' : 'Productores'}
            value={producers.map(producerCodeLabel).join(', ')}
            wide={producers.length > 1}
          />
        )}
      </dl>
    </div>
  )
}

function PhoneFact({ label, value, wide }: { label: string; value: string | undefined; wide?: boolean }) {
  return (
    <div className={cn('min-w-0', wide && 'col-span-2')}>
      <Caption>{label}</Caption>
      <dd className="mt-0.5 text-[14px] break-words text-ink-3">
        {value === undefined ? <Skeleton h={14} my={4} /> : <span className={ARRIVES}>{value}</span>}
      </dd>
    </div>
  )
}

/** What the record's top says of the client: who they are at once, the rest when it loads. */
function RecordHeader({ known, client, onOpenPayments }: RecordHeaderProps) {
  const contacts = useContacts(client)
  const producers = client ? clientProducers(client) : []

  return (
    <div className="shrink-0 border-b border-line-2 px-5 pt-5 pb-4">
      <Group justify="space-between" align="flex-start" gap="md" wrap="nowrap">
        <Group gap="md" wrap="nowrap" className="min-w-0">
          <Avatar size={56} radius="xl" color="violet" variant="light" data-shared="mark" className="shrink-0">
            <span className="text-[20px] font-semibold">{initials(known.firstName, known.lastName)}</span>
          </Avatar>
          <div className="min-w-0">
            <Text component="h2" fz={20} fw={600} lh={1.2} lts="-0.02em" data-shared="name" className="w-fit">
              {known.firstName} {known.lastName}
            </Text>
            <Group gap={8} mt={6}>
              <Text size="sm" c="dimmed">
                DNI <span className="font-mono tabular-nums">{known.dni}</span>
              </Text>
              <StandingBadges client={client} onOpenPayments={onOpenPayments} />
            </Group>
            <AskAssistantButton question={ASK_SUMMARY} label="Resumir con el asistente" className="mt-2.5" />
          </div>
        </Group>

        <Group gap="xs" wrap="nowrap" className="shrink-0">
          {!client && CONTACT_PLACES.map(place => <Skeleton key={place} circle height={34} />)}
          {contacts.map(({ key, label, href, icon: Icon, accent }) => (
            <ContactButton key={key} label={label} href={href} accent={accent} external={accent}>
              <Icon className={accent ? 'size-[18px]' : 'size-4'} />
            </ContactButton>
          ))}
          <Modal.CloseButton ml={4} />
        </Group>
      </Group>

      <Paper withBorder radius="md" px="md" py="sm" mt="md" className="bg-secondary/30">
        <SimpleGrid cols={2} spacing="xl" verticalSpacing="sm">
          <InfoCell icon={Mail} label="Email" value={client && (client.email ?? '—')} />
          <InfoCell icon={Phone} label="Teléfono" value={client && (client.phone ?? '—')} />
          <InfoCell icon={MapPin} label="Ciudad" value={client && (client.city ?? '—')} />
          <InfoCell icon={User} label="Cliente desde" value={client && formatDate(client.createdAt)} />
          {producers.length > 0 && (
            <InfoCell
              icon={Briefcase}
              label={producers.length === 1 ? 'Productor' : 'Productores'}
              value={producers.map(producerCodeLabel).join(', ')}
              className="col-span-2"
            />
          )}
        </SimpleGrid>
      </Paper>
    </div>
  )
}

/** A tab as tall as a finger needs. */
const TAB = 'touch:h-[44px] touch:text-[14.5px]'

function PoliciesSkeleton() {
  return (
    <Stack gap="sm">
      {Array.from({ length: 3 }).map((_, i) => (
        <Skeleton key={i} h={112} radius="md" />
      ))}
    </Stack>
  )
}

/** The open tab's content. Only that one is mounted: Documentos asks Triunfo for each policy's files. */
function RecordTabs({ client, phone }: { client: AdminClientDetail; phone: boolean }) {
  const manyProducers = clientProducers(client).length > 1
  return (
    // On a phone the whole record scrolls, and the assistant's round button floats over its end.
    <div className={phone ? 'pb-20' : 'min-h-0 flex-1 overflow-y-auto'}>
      <TabPanels
        px={phone ? 'md' : 'lg'}
        pt="md"
        panels={{
          polizas:
            client.policies.length === 0 ? (
              <PanelState kind="empty" icon={Shield} title="Este asegurado no tiene pólizas registradas." bare />
            ) : (
              <Stack gap="sm" pb="lg">
                {policiesDueFirst(client.policies).map(p => (
                  <PolizaCard key={p.id} poliza={p} showProducer={manyProducers} />
                ))}
              </Stack>
            ),
          pagos: <PagosTab client={client} />,
          documentos: <AseguradoDocumentosTab client={client} />,
        }}
      />
    </div>
  )
}

/** The record itself: loading or with its data. Lives as long as the dialog is on screen. */
function AseguradoRecord({
  clientId,
  known,
  defaultTab,
  phone,
}: {
  clientId: number
  known: KnownClient | undefined
  defaultTab: SheetTab
  phone: boolean
}) {
  const { data: client, isLoading } = useAdminClient(clientId)
  const [tab, setTab] = useState<SheetTab>(defaultTab)
  const scrollerRef = useRef<HTMLDivElement>(null)
  const tabsRef = useRef<HTMLDivElement>(null)
  // Who it is: from the list it was opened from until the record itself loads.
  const person = client ?? (isLoading ? known : undefined)

  // On a phone the tabs share the scroll with what is above them: another tab starts at its top, not halfway down.
  const openTab = (next: SheetTab, reveal = false) => {
    setTab(next)
    const scroller = scrollerRef.current
    const start = tabsRef.current?.offsetTop ?? 0
    if (scroller && (reveal || scroller.scrollTop > start)) scroller.scrollTop = start
  }

  const tabs = (
    <Tabs
      ref={tabsRef}
      value={tab}
      onChange={v => v && openTab(v as SheetTab)}
      className={phone ? 'min-h-full' : 'flex min-h-0 flex-1 flex-col'}
    >
      <TabsList
        grow
        px={phone ? 0 : 'lg'}
        className={phone ? 'sticky top-0 z-10 bg-(--mantine-color-body)' : 'shrink-0'}
      >
        <Tabs.Tab value="polizas" leftSection={<Shield className="size-3.5" />} className={TAB}>
          Pólizas
        </Tabs.Tab>
        <Tabs.Tab value="pagos" leftSection={<CreditCard className="size-3.5" />} className={TAB}>
          Pagos
        </Tabs.Tab>
        <Tabs.Tab
          data-help="asegurado-documentos"
          value="documentos"
          leftSection={<FileText className="size-3.5" />}
          className={TAB}
        >
          Documentos
        </Tabs.Tab>
      </TabsList>

      <Crossfade swapKey={client ? 'ready' : 'loading'} fill={!phone}>
        {client ? (
          <RecordTabs client={client} phone={phone} />
        ) : (
          <div className="px-5 pt-4 pb-5">
            <PoliciesSkeleton />
          </div>
        )}
      </Crossfade>
    </Tabs>
  )

  return (
    <>
      {/* The dialog's name: only one, outside what fades (Mantine drops it when a second title unmounts). */}
      <Modal.Title className="sr-only">
        {person ? `${person.firstName} ${person.lastName}` : isLoading ? 'Cargando asegurado' : 'Detalle de asegurado'}
      </Modal.Title>
      <Crossfade swapKey={person ? 'record' : isLoading ? 'loading' : 'missing'} fill>
        {person ? (
          phone ? (
            <>
              <PhoneBar known={person} />
              <div ref={scrollerRef} className="relative min-h-0 flex-1 overflow-y-auto">
                <PhoneHeader client={client} onOpenPayments={() => openTab('pagos', true)} />
                {tabs}
              </div>
            </>
          ) : (
            <>
              {/* ── Header (fixed) ──────────────────────────────────────────── */}
              <RecordHeader known={person} client={client} onOpenPayments={() => openTab('pagos')} />
              {/* ── Tabs + scrollable body ──────────────────────────────────── */}
              {tabs}
            </>
          )
        ) : isLoading ? (
          <Stack gap="lg" p="lg">
            <Group gap="md">
              <Skeleton circle height={56} />
              <Stack gap={8}>
                <Skeleton h={20} w={192} />
                <Skeleton h={16} w={112} />
              </Stack>
            </Group>
            <Skeleton h={1} />
            <PoliciesSkeleton />
          </Stack>
        ) : (
          <div className="h-40" />
        )}
      </Crossfade>
    </>
  )
}

export function AseguradoSheet({ clientId, known, onClose, defaultTab = 'polizas' }: AseguradoSheetProps) {
  // Closing takes a moment: the record stays until the dialog is gone.
  const shownId = useLastPresent(clientId)
  const shownKnown = useWhileOpen(known, clientId !== null)
  const { root, surfaceRef, phone, height } = useRecordDialog(clientId !== null, onClose)
  useAssistantRecord(clientId !== null ? { kind: 'asegurado', id: clientId } : null)

  return (
    <Modal.Root {...root} size={768}>
      <Modal.Overlay />
      <Modal.Content ref={surfaceRef} data-shared-surface="dialog">
        {/* The layout goes in a div of its own: Mantine also puts Content's className on the modal's outer box. */}
        <div className={cn('flex flex-col overflow-hidden', height)}>
          {shownId !== null && (
            <AseguradoRecord
              key={shownId}
              clientId={shownId}
              known={shownKnown}
              defaultTab={defaultTab}
              phone={phone}
            />
          )}
        </div>
      </Modal.Content>
    </Modal.Root>
  )
}
