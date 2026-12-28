'use client'

import { useState, type ReactNode } from 'react'
import { AlertCircle, CheckCheck, Eye, EyeOff, Phone, RotateCcw, Send } from 'lucide-react'
import { toast } from 'sonner'
import {
  ActionIcon,
  Avatar,
  Button,
  Checkbox,
  Group,
  Loader,
  Paper,
  Table,
  Text,
  TextInput,
  Tooltip,
} from '@mantine/core'
import { WhatsAppIcon } from '@/components/ui/brand-icons'
import { ApiError } from '@/lib/api-client'
import { cn } from '@/lib/utils'
import type { CobranzasScopeQuery } from '@/types/api/cobranzas'
import type {
  ExpiredPolicy,
  ExpiredPolicySort,
  ExpiryNoticeSkipReason,
  SendExpiryNoticesResponse,
} from '@/types/api/expired-policies'
import { useAddressFilters, useLastPage } from '../hooks/use-address'
import { usePlanFeature } from '../hooks/use-billing'
import { useExpiredPolicies, useExpiredPolicyActions } from '../hooks/use-expired-policies'
import { useProfile } from '../hooks/use-profile'
import { PAGE_PARAM, flag } from '../lib/address-params'
import { formatCalendarDay, formatDate, initials, policyName, RISK_LABELS, RiskIcon } from '../lib/asegurados-ui'
import { COBRANZAS_HEAD_ROW, CobranzasPager, CobranzasSortSelect, COBRANZA_SORT_PARAM } from './cobranzas-sort-select'
import { InboxMessageText } from './inbox-message-text'
import { Crossfade, listState } from './crossfade'
import { useLastPresent } from '../hooks/use-last-present'
import { useShownView } from '../hooks/use-shown-view'
import { useRecordPrefetch } from '../hooks/use-record-prefetch'
import { openShared } from '../lib/shared-element'
import { PanelState } from './panel-ui'
import { Modal } from './panel-modal'

const PAGE_SIZE = 25

/** The reasons the office gives most; any other goes in the text. */
const HIDE_REASONS = ['Vendió el vehículo', 'Se aseguró en otra compañía', 'No quiere renovar']

const SKIP_LABELS: Record<ExpiryNoticeSkipReason, string> = {
  NO_PHONE: 'sin teléfono',
  ALREADY_NOTIFIED: 'ya avisadas este mes',
  SENDING: 'en envío',
}

function expiredLabel(days: number): string {
  if (days <= 0) return 'venció hoy'
  if (days === 1) return 'hace 1 día'
  if (days < 60) return `hace ${days} días`
  const months = Math.round(days / 30)
  return `hace ${months} meses`
}

/** What the policy covered, as the client knows it. */
function itemOf(policy: ExpiredPolicy): string {
  return policy.licensePlate ?? policyName({ riskType: policy.riskType, product: policy.product })
}

/** The notice as the client will read it (the same text as the Meta template). */
function noticeText(policy: ExpiredPolicy, orgName: string): string {
  // The API sends it with the text the notices use today (the organization's own once Meta approved it).
  if (policy.message) return policy.message
  const name = policy.client.firstName.split(/\s+/)[0] || policy.client.firstName
  return (
    `Hola ${name}, te escribimos de ${orgName}, tu productor de seguros. ` +
    `Tu póliza ${policy.certificateNumber} (${itemOf(policy)}) venció el ${formatCalendarDay(policy.validTo)}. ` +
    `Si querés renovarla o cotizar otra opción, respondé este mensaje y te ayudamos.`
  )
}

/** Pre-filled WhatsApp link with the same text, for the office's own phone. */
function renewalWhatsappUrl(policy: ExpiredPolicy, orgName: string): string {
  const digits = (policy.client.phone ?? '').replace(/\D/g, '')
  return `https://wa.me/${digits}?text=${encodeURIComponent(noticeText(policy, orgName))}`
}

/** What a send came back with, in one line for the office. */
function summarizeSend(result: SendExpiryNoticesResponse): string {
  const sent = result.sent === 1 ? '1 aviso en camino' : `${result.sent} avisos en camino`
  if (!result.skipped.length) return sent
  const reasons = new Map<ExpiryNoticeSkipReason, number>()
  for (const s of result.skipped) reasons.set(s.reason, (reasons.get(s.reason) ?? 0) + 1)
  const skipped = [...reasons].map(([reason, n]) => `${n} ${SKIP_LABELS[reason]}`).join(', ')
  return `${sent}; sin enviar: ${skipped}`
}

// ─── Notice status ───────────────────────────────────────────────────────────────

function NoticeCell({ policy }: { policy: ExpiredPolicy }) {
  const notice = policy.notice
  if (!notice) return <span className="text-muted-foreground">—</span>
  const when = <span className="font-mono tabular-nums">{formatDate(notice.sentAt ?? notice.createdAt)}</span>
  switch (notice.status) {
    case 'SENDING':
      return (
        <Group gap={6} wrap="nowrap">
          <Loader size={12} />
          <Text size="xs" c="dimmed">
            Enviando…
          </Text>
        </Group>
      )
    case 'SENT': {
      // Meta took it; only its later callbacks say the client got it.
      const delivered = !!notice.deliveredAt
      return (
        <div>
          <Text size="xs" c={delivered ? 'green' : 'blue'} className="inline-flex items-center gap-1">
            <WhatsAppIcon className="size-3.5" />
            {notice.readAt ? 'Leído' : delivered ? 'Entregado' : 'Enviado, sin entregar'}
          </Text>
          <Text fz={11} c="dimmed">
            {when}
          </Text>
        </div>
      )
    }
    case 'MARKED':
      return (
        <div>
          <Text size="xs" c="green" className="inline-flex items-center gap-1">
            <CheckCheck className="size-3.5" />
            Avisado a mano
          </Text>
          <Text fz={11} c="dimmed">
            {when}
          </Text>
        </div>
      )
    case 'FAILED':
      return (
        <Tooltip label={notice.error ?? 'No se pudo enviar el aviso.'} openDelay={150} multiline maw={320}>
          <Text size="xs" c="red" className="inline-flex cursor-default items-center gap-1">
            <AlertCircle className="size-3.5" />
            {notice.sentAt ? 'No se entregó' : 'No se envió'}
          </Text>
        </Tooltip>
      )
  }
}

// ─── Row ────────────────────────────────────────────────────────────────────────

/** An action of a row: an icon button or link with its tooltip. */
function RowAction({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Tooltip label={label} openDelay={150}>
      {children}
    </Tooltip>
  )
}

function ExpiredPolicyRow({
  policy,
  orgName,
  showingHidden,
  selected,
  onToggle,
  onSelect,
  onHide,
  onUnhide,
  busy,
}: {
  policy: ExpiredPolicy
  orgName: string
  showingHidden: boolean
  selected: boolean
  onToggle: () => void
  onSelect: () => void
  onHide: () => void
  onUnhide: () => void
  busy: boolean
}) {
  const fullName = `${policy.client.lastName}, ${policy.client.firstName}`
  const label = policyName({ riskType: policy.riskType, product: policy.product })
  const canTick = !showingHidden && policy.notice?.status !== 'SENDING'
  const hideLabel = showingHidden ? 'Volver a mostrar' : 'Ocultar: no se renueva'
  const prefetch = useRecordPrefetch()
  return (
    <Table.Tr
      role="button"
      tabIndex={0}
      aria-label={`Ver detalle de ${fullName}`}
      bg={selected ? 'var(--mantine-primary-color-light)' : undefined}
      className={cn(
        'group cursor-pointer focus-visible:bg-(--mantine-primary-color-light) focus-visible:outline-none',
        !showingHidden && 'fold:[--fold-columns:auto_minmax(0,1fr)_auto]',
      )}
      onClick={e => openShared(e.currentTarget, onSelect)}
      {...prefetch.client(policy.client.id)}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          openShared(e.currentTarget, onSelect)
        }
      }}
    >
      {!showingHidden && (
        <Table.Td
          w={40}
          pl="md"
          pr={0}
          className="fold:row-span-2 fold:self-start fold:pt-1!"
          onClick={e => e.stopPropagation()}
        >
          <Checkbox
            size="xs"
            checked={selected}
            disabled={!canTick}
            onChange={onToggle}
            aria-label={`Elegir la póliza ${policy.certificateNumber}`}
          />
        </Table.Td>
      )}

      <Table.Td pl={showingHidden ? 'md' : 'xs'}>
        <Group gap="sm" wrap="nowrap">
          <Avatar size={30} radius="xl" color="violet" variant="light" data-shared="mark" className="shrink-0">
            <span className="text-[11px] font-semibold">
              {initials(policy.client.firstName, policy.client.lastName)}
            </span>
          </Avatar>
          <div className="min-w-0">
            <Text size="sm" fw={500} truncate data-shared="name" className="w-fit max-w-full">
              {fullName}
            </Text>
            <Text size="xs" c="dimmed">
              DNI <span className="font-mono tabular-nums">{policy.client.dni}</span>
              {!policy.client.phone && <span className="text-amber-700 dark:text-amber"> · sin teléfono</span>}
            </Text>
          </div>
        </Group>
      </Table.Td>

      <Table.Td className="fold:order-1">
        <Group gap={10} wrap="nowrap">
          <span
            title={RISK_LABELS[policy.riskType]}
            className="flex size-6 shrink-0 items-center justify-center rounded-sm border border-line-2 bg-secondary/60 text-ink-3"
          >
            <RiskIcon type={policy.riskType} className="size-3.5" />
          </span>
          <div className="min-w-0">
            <Text size="sm" truncate>
              {policy.licensePlate ? (
                <span className="font-mono font-medium tracking-wider">{policy.licensePlate}</span>
              ) : (
                label
              )}
              {policy.vehicle && <span className="text-muted-foreground"> · {policy.vehicle}</span>}
            </Text>
            <Text size="xs" c="dimmed">
              Póliza <span className="font-mono tabular-nums">{policy.certificateNumber}</span>
              {policy.producerCode ? (
                <>
                  {' · '}
                  <span className="font-mono tabular-nums">{policy.producerCode.code}</span>
                </>
              ) : null}
            </Text>
          </div>
        </Group>
      </Table.Td>

      <Table.Td className="fold:text-right">
        <Text size="sm" fw={500} c="red" className="whitespace-nowrap">
          {expiredLabel(policy.daysExpired)}
        </Text>
        <Text size="xs" c="dimmed" className="font-mono tabular-nums">
          {formatCalendarDay(policy.validTo)}
        </Text>
      </Table.Td>

      <Table.Td className="hidden lg:table-cell fold:hidden">
        <Text size="sm" c="dimmed">
          {policy.paymentMethod ?? '—'}
        </Text>
        {policy.unpaidInstallments > 0 && (
          <Text fz={11} className="text-amber-700 dark:text-amber">
            <span className="font-mono tabular-nums">{policy.unpaidInstallments}</span>{' '}
            {policy.unpaidInstallments === 1 ? 'cuota sin pagar' : 'cuotas sin pagar'}
          </Text>
        )}
        {showingHidden && policy.hiddenReason && (
          <Text fz={11} c="dimmed">
            Oculta: {policy.hiddenReason}
          </Text>
        )}
      </Table.Td>

      <Table.Td
        className={cn(
          'hidden md:table-cell',
          policy.notice ? 'fold:order-2 fold:col-span-2 fold:col-start-1' : 'fold:hidden',
        )}
      >
        <NoticeCell policy={policy} />
      </Table.Td>

      <Table.Td pr="md" ta="right" className="fold:order-1">
        <Group gap={2} justify="flex-end" wrap="nowrap" onClick={e => e.stopPropagation()}>
          {policy.client.phone && (
            <RowAction label="Escribir desde tu WhatsApp">
              <ActionIcon
                component="a"
                href={renewalWhatsappUrl(policy, orgName)}
                target="_blank"
                rel="noopener noreferrer"
                variant="subtle"
                color="gray"
                aria-label="Escribir desde tu WhatsApp"
              >
                <WhatsAppIcon className="size-4" />
              </ActionIcon>
            </RowAction>
          )}
          {policy.client.phone && (
            <RowAction label="Llamar">
              <ActionIcon
                component="a"
                href={`tel:${policy.client.phone}`}
                variant="subtle"
                color="gray"
                aria-label="Llamar"
              >
                <Phone className="size-4" />
              </ActionIcon>
            </RowAction>
          )}
          <RowAction label={hideLabel}>
            <ActionIcon
              variant="subtle"
              color="gray"
              loading={busy}
              onClick={showingHidden ? onUnhide : onHide}
              aria-label={hideLabel}
            >
              {showingHidden ? <RotateCcw className="size-4" /> : <EyeOff className="size-4" />}
            </ActionIcon>
          </RowAction>
        </Group>
      </Table.Td>
    </Table.Tr>
  )
}

// ─── Dialogs ──────────────────────────────────────────────────────────────────────

function HideDialog({
  policy,
  pending,
  onConfirm,
  onClose,
}: {
  policy: ExpiredPolicy | null
  pending: boolean
  onConfirm: (reason: string) => void
  onClose: () => void
}) {
  const [reason, setReason] = useState('')
  const shown = useLastPresent(policy)
  const close = () => {
    setReason('')
    onClose()
  }
  return (
    <Modal
      opened={policy !== null}
      onClose={close}
      closeOnClickOutside={!pending}
      closeOnEscape={!pending}
      centered
      size="md"
      title={<Text fw={600}>Ocultar póliza vencida</Text>}
    >
      <Text size="sm" c="dimmed">
        {shown
          ? `La póliza ${shown.certificateNumber} de ${shown.client.firstName} ${shown.client.lastName} sale de la lista. Podés volver a verla en "Ocultas".`
          : ''}
      </Text>
      <Group gap={6} mt="md">
        {HIDE_REASONS.map(preset => (
          <Button
            key={preset}
            size="compact-sm"
            variant={reason === preset ? 'light' : 'default'}
            aria-pressed={reason === preset}
            fw={500}
            onClick={() => setReason(preset)}
          >
            {preset}
          </Button>
        ))}
      </Group>
      <TextInput
        size="sm"
        mt="sm"
        placeholder="Motivo (opcional)"
        value={reason}
        maxLength={120}
        onChange={e => setReason(e.currentTarget.value)}
      />
      <Group justify="flex-end" gap="xs" mt="lg">
        <Button variant="default" onClick={close}>
          Cancelar
        </Button>
        <Button loading={pending} onClick={() => onConfirm(reason)}>
          Ocultar
        </Button>
      </Group>
    </Modal>
  )
}

/** "Enviar aviso": how many go out, and the message as the first client will read it. */
function SendDialog({
  policies,
  orgName,
  pending,
  onConfirm,
  onClose,
}: {
  policies: ExpiredPolicy[]
  orgName: string
  pending: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  const shown = useLastPresent(policies.length > 0 ? policies : null) ?? policies
  const sample = shown[0]
  return (
    <Modal
      opened={policies.length > 0}
      onClose={onClose}
      closeOnClickOutside={!pending}
      closeOnEscape={!pending}
      centered
      size={512}
      title={
        <Text fw={600}>
          {shown.length === 1 ? 'Enviar 1 aviso por WhatsApp' : `Enviar ${shown.length} avisos por WhatsApp`}
        </Text>
      }
    >
      <Text size="sm" c="dimmed">
        Cada cliente recibe este mensaje con sus datos, desde el número por el que ya habla con la oficina. Lo que
        responda llega a la bandeja de Whatsapp.
      </Text>
      {sample && (
        <Paper
          withBorder
          radius="md"
          p="sm"
          mt="md"
          bg="var(--color-secondary)"
          className="text-[13px] leading-relaxed"
        >
          <InboxMessageText text={noticeText(sample, orgName)} />
        </Paper>
      )}
      <Group justify="flex-end" gap="xs" mt="lg">
        <Button variant="default" onClick={onClose}>
          Cancelar
        </Button>
        <Button loading={pending} onClick={onConfirm} leftSection={<Send className="size-4" />}>
          Enviar
        </Button>
      </Group>
    </Modal>
  )
}

// ─── Tab ─────────────────────────────────────────────────────────────────────────

const FILTERS = { showHidden: flag('ocultas'), sort: COBRANZA_SORT_PARAM, page: PAGE_PARAM }

export function ExpiredPoliciesTab({
  scope,
  search,
  onSelectClient,
}: {
  scope: CobranzasScopeQuery
  search: string
  onSelectClient: (client: ExpiredPolicy['client']) => void
}) {
  const [{ showHidden, sort, page }, setFilters] = useAddressFilters(FILTERS)
  const [toHide, setToHide] = useState<ExpiredPolicy | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [confirmSend, setConfirmSend] = useState(false)
  const { data: profile } = useProfile()
  const orgName = profile?.organization?.displayName ?? profile?.organization?.name ?? 'tu productor de seguros'

  const { data, isLoading, isError, isPlaceholderData } = useExpiredPolicies({
    ...scope,
    search,
    hidden: showHidden,
    sort,
    page,
    pageSize: PAGE_SIZE,
  })
  // «Ocultas» changes the columns and actions of the rows: each list is drawn with its own.
  const shown = useShownView({ scope, hidden: showHidden, sort, page }, isPlaceholderData)
  useLastPage(page, isPlaceholderData ? undefined : data?.totalPages, next => setFilters({ page: next }))
  const hiddenRows = shown.view.hidden
  const { hide, unhide, send, mark } = useExpiredPolicyActions()
  const notices = usePlanFeature('expiry_notices')

  const rows = data?.data ?? []
  const total = data?.total ?? 0
  const hiddenCount = data?.hiddenCount ?? 0
  const templateReady = data?.templateReady ?? false
  const totalPages = data?.totalPages ?? 1
  const rangeStart = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const rangeEnd = Math.min(page * PAGE_SIZE, total)

  // Only what is on screen can be acted on: a row that left the page is dropped.
  const selectable = rows.filter(row => row.notice?.status !== 'SENDING')
  const selected = selectable.filter(row => selectedIds.has(row.id))
  const allSelected = selectable.length > 0 && selected.length === selectable.length

  const changeFilters: typeof setFilters = changes => {
    setFilters(changes)
    setSelectedIds(new Set())
  }
  const toggleHidden = () => changeFilters({ showHidden: !showHidden })
  const changeSort = (sort: ExpiredPolicySort) => changeFilters({ sort })
  const changePage = (page: number) => changeFilters({ page })
  const toggle = (id: number) =>
    setSelectedIds(current => {
      const ids = new Set(current)
      if (ids.has(id)) ids.delete(id)
      else ids.add(id)
      return ids
    })
  const toggleAll = () => setSelectedIds(allSelected ? new Set() : new Set(selectable.map(row => row.id)))

  const confirmHide = (reason: string) => {
    if (!toHide) return
    setBusyId(toHide.id)
    hide.mutate(
      { id: toHide.id, reason: reason.trim() || undefined },
      {
        onSuccess: () => {
          toast.success('Póliza oculta de la lista')
          setToHide(null)
        },
        onError: () => toast.error('No se pudo ocultar la póliza'),
        onSettled: () => setBusyId(null),
      },
    )
  }
  const restore = (policy: ExpiredPolicy) => {
    setBusyId(policy.id)
    unhide.mutate(policy.id, {
      onSuccess: () => toast.success('La póliza vuelve a la lista'),
      onError: () => toast.error('No se pudo volver a mostrar la póliza'),
      onSettled: () => setBusyId(null),
    })
  }
  const failed = (error: unknown, fallback: string) =>
    toast.error(error instanceof ApiError && error.status < 500 ? error.message : fallback)
  const sendSelected = () =>
    send.mutate(
      selected.map(row => row.id),
      {
        onSuccess: result => {
          toast.success(summarizeSend(result))
          setConfirmSend(false)
          setSelectedIds(new Set())
        },
        onError: error => failed(error, 'No se pudieron enviar los avisos'),
      },
    )
  const markSelected = () =>
    mark.mutate(
      selected.map(row => row.id),
      {
        onSuccess: result => {
          toast.success(
            result.marked === 1 ? '1 póliza marcada como avisada' : `${result.marked} pólizas marcadas como avisadas`,
          )
          setSelectedIds(new Set())
        },
        onError: error => failed(error, 'No se pudieron marcar las pólizas'),
      },
    )

  const sendBlocked = !notices.included
    ? notices.byRole
      ? 'Tu usuario no tiene habilitado el envío de avisos de pólizas vencidas. Lo define el soporte de la plataforma.'
      : `El plan de tus números no incluye el envío de avisos de pólizas vencidas${
          notices.availableIn ? `: está desde el plan ${notices.availableIn}` : ''
        }. El plan de cada número se elige en Facturación.`
    : !templateReady
      ? 'La plantilla de WhatsApp todavía está en revisión de Meta.'
      : null

  return (
    <>
      <Group justify="space-between" gap="sm" mb="md">
        <Text size="sm" c="dimmed" maw={576}>
          Pólizas que vencieron en el último año y no se renovaron, sin las anuladas por Triunfo ni las que ya tienen
          otra póliza vigente.
        </Text>
        <Group gap="xs">
          {!showHidden && (
            <>
              <Tooltip label={sendBlocked} disabled={!sendBlocked} openDelay={150} multiline maw={320}>
                <span data-help="vencidas-enviar">
                  <Button
                    size="sm"
                    disabled={selected.length === 0 || !notices.included || !templateReady || send.isPending}
                    onClick={() => setConfirmSend(true)}
                    leftSection={<Send className="size-4" />}
                  >
                    Enviar aviso{selected.length > 0 ? ` (${selected.length})` : ''}
                  </Button>
                </span>
              </Tooltip>
              <Button
                size="sm"
                variant="default"
                disabled={selected.length === 0}
                loading={mark.isPending}
                onClick={markSelected}
                leftSection={<CheckCheck className="size-4" />}
              >
                Avisados a mano{selected.length > 0 ? ` (${selected.length})` : ''}
              </Button>
            </>
          )}
          <CobranzasSortSelect value={sort} onChange={changeSort} />
          <Button
            size="sm"
            variant={showHidden ? 'filled' : 'default'}
            onClick={toggleHidden}
            leftSection={showHidden ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
          >
            {showHidden ? 'Volver a la lista' : `Ocultas (${hiddenCount})`}
          </Button>
        </Group>
      </Group>

      <Crossfade swapKey={listState({ isLoading, isError, isEmpty: rows.length === 0 })}>
        {isError ? (
          <PanelState kind="error" title="No se pudieron cargar las pólizas vencidas." />
        ) : isLoading ? (
          <PanelState kind="loading" skeleton="rows" />
        ) : rows.length === 0 ? (
          <PanelState
            kind="empty"
            title={
              showHidden
                ? 'No hay pólizas ocultas.'
                : search
                  ? 'No se encontraron pólizas vencidas para esa búsqueda.'
                  : 'No hay pólizas vencidas sin renovar. Tu cartera está al día.'
            }
          />
        ) : (
          <Crossfade swapKey={shown.key}>
            <Paper withBorder radius="md" className="overflow-hidden">
              <Table.ScrollContainer minWidth={720} className="table-fold">
                <Table fz={13} verticalSpacing={8} horizontalSpacing="xs" highlightOnHover>
                  <Table.Thead className="bg-secondary/40">
                    <Table.Tr className={COBRANZAS_HEAD_ROW}>
                      {!hiddenRows && (
                        <Table.Th data-help="vencidas-tildar" w={40} pl="md" pr={0}>
                          <Checkbox
                            size="xs"
                            checked={allSelected}
                            disabled={selectable.length === 0}
                            onChange={toggleAll}
                            aria-label="Elegir todas las pólizas de la página"
                          />
                        </Table.Th>
                      )}
                      <Table.Th pl={hiddenRows ? 'md' : 'xs'}>Asegurado</Table.Th>
                      <Table.Th className="fold:hidden">Póliza</Table.Th>
                      <Table.Th className="fold:hidden">Venció</Table.Th>
                      <Table.Th className="hidden lg:table-cell fold:hidden">Medio de pago</Table.Th>
                      <Table.Th className="hidden md:table-cell fold:hidden">Aviso</Table.Th>
                      <Table.Th pr="md" ta="right" className="fold:hidden">
                        Acciones
                      </Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody className={isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
                    {rows.map(policy => (
                      <ExpiredPolicyRow
                        key={policy.id}
                        policy={policy}
                        orgName={orgName}
                        showingHidden={hiddenRows}
                        selected={selectedIds.has(policy.id)}
                        busy={busyId === policy.id}
                        onToggle={() => toggle(policy.id)}
                        onSelect={() => onSelectClient(policy.client)}
                        onHide={() => setToHide(policy)}
                        onUnhide={() => restore(policy)}
                      />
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
            onPage={changePage}
            summary={
              <>
                Mostrando{' '}
                <span className="font-mono text-ink-3 tabular-nums">
                  {rangeStart}–{rangeEnd}
                </span>{' '}
                de <span className="font-mono text-ink-3 tabular-nums">{total}</span>{' '}
                {total === 1 ? 'póliza' : 'pólizas'}
              </>
            }
          />
        )}
      </Crossfade>

      <HideDialog policy={toHide} pending={hide.isPending} onConfirm={confirmHide} onClose={() => setToHide(null)} />
      <SendDialog
        policies={confirmSend ? selected : []}
        orgName={orgName}
        pending={send.isPending}
        onConfirm={sendSelected}
        onClose={() => setConfirmSend(false)}
      />
    </>
  )
}
