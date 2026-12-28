import { useEffect, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Ban,
  BellRing,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  ListTodo,
  MoreVertical,
  RotateCcw,
  Search,
  Send,
  StickyNote,
  Trophy,
  Undo2,
  UserPlus,
  UserX,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  ActionIcon,
  Badge,
  Button,
  Checkbox,
  Group,
  Loader,
  Menu,
  Paper,
  Select,
  Skeleton,
  Stack,
  Table,
  Text,
  Textarea,
  TextInput,
  Tooltip,
} from '@mantine/core'
import { WhatsAppIcon } from '@/components/ui/brand-icons'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { ApiError } from '@/lib/api-client'
import type {
  Campaign,
  CampaignCandidate,
  CampaignCandidatesResponse,
  CampaignOpportunity,
  CampaignSort,
  CampaignSortField,
  CampaignSortOrder,
  CancellationReason,
  OpportunityFilter,
  OpportunityLostReason,
  UpdateOpportunityRequest,
} from '@/types/api/campaigns'
import type { TaskPerson } from '@/types/api/tasks'
import { useCampaignActions, useCampaignCandidates } from '../hooks/use-campaigns'
import { useScopeFilterState } from '../hooks/use-scope-filter-state'
import { useRole } from '../hooks/use-role'
import { useTaskPeople } from '../hooks/use-tasks'
import { formatDate } from '../lib/asegurados-ui'
import {
  CANCELLATION_REASON_LABELS,
  candidateMessage,
  formatPremium,
  LOST_REASON_LABELS,
  LOST_REASON_ORDER,
  OPPORTUNITY_STATUS_COLORS,
  OPPORTUNITY_STATUS_LABELS,
  OPPORTUNITY_STATUS_ORDER,
  sendBlockedReason,
  summarizeSend,
} from '../lib/campaigns-format'
import { ScopeFilter } from './scope-filter'

import { Crossfade, listState } from './crossfade'
import { useLastPresent } from '../hooks/use-last-present'
import { useShownView } from '../hooks/use-shown-view'
import { useWhileOpen } from '../hooks/use-while-open'
import { PanelState } from './panel-ui'
import { Modal } from './panel-modal'
import { type AddressParam, PAGE_PARAM, flag, labelParam, optionalChoice } from '../lib/address-params'
import { useAddressFilters, useLastPage } from '../hooks/use-address'

const PAGE_SIZE = 25
const COLUMNS = 7
/** What the API takes in one "Crear tarea". */
const MAX_TASKS = 50

/** The Select value of an empty choice ("Todos…", "Sin asignar"): the state keeps it as ''. */
const ANY = '__any__'
const REASONS = Object.keys(CANCELLATION_REASON_LABELS) as CancellationReason[]

const fromSelect = (value: string | null) => (!value || value === ANY ? '' : value)

/** " (3)" after an action's label, with the count in the panel's mono numbers. */
function CountSuffix({ value }: { value: number }) {
  if (value <= 0) return null
  return (
    <>
      {' ('}
      <span className="font-mono tabular-nums">{value}</span>)
    </>
  )
}

const failed = (error: unknown, fallback: string) =>
  toast.error(error instanceof ApiError && error.status < 500 ? error.message : fallback)

/**
 * The next contact of a campaign that writes more than once: highlighted when
 * it is due (the client is back on the to-do), quiet while it waits.
 */
function FollowUpBadge({ candidate }: { candidate: CampaignCandidate }) {
  const followUp = candidate.followUp
  if (!followUp || candidate.optedOut) return null
  if (!followUp.due) {
    const status = candidate.opportunity?.status
    // Answered, closed or already on the last contact: nothing else goes out.
    if ((status && status !== 'CONTACTED') || followUp.step >= followUp.of) return null
    return (
      <Text size="xs" c="dimmed" mt={4}>
        Sigue otro contacto si no responde
      </Text>
    )
  }
  return (
    <Badge
      variant="light"
      color="yellow"
      size="sm"
      radius="sm"
      tt="none"
      mt={4}
      leftSection={<BellRing className="size-3" />}
    >
      {followUp.label}
    </Badge>
  )
}

/**
 * «Enviar automáticamente»: what the campaign will do with this person on its own (the next message and when), or
 * why it will not write to them. Nothing while that is off.
 */
function AutoPlanNote({ candidate }: { candidate: CampaignCandidate }) {
  const auto = candidate.auto
  if (!auto) return null
  if (auto.skipped !== null) {
    // Written to as many times as it does, or already answered: the columns next to it say so.
    if (auto.skipped === 'DONE' || auto.skipped === 'ANSWERED') return null
    return (
      <Text size="xs" c="dimmed" mt={4}>
        No sale solo: {auto.reason.charAt(0).toLowerCase() + auto.reason.slice(1)}
      </Text>
    )
  }
  const at = new Date(auto.sendAt)
  const when = auto.due
    ? 'en minutos'
    : `el ${at.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' })} a las ${at.toLocaleTimeString('es-AR', { hour: 'numeric', minute: '2-digit', hour12: false })}`
  return (
    <Text size="xs" c="violet" mt={4} className="flex items-center gap-1">
      <Clock className="size-3" />
      {auto.step === 2 ? 'Segundo mensaje' : 'Sale solo'} {when}
    </Text>
  )
}

/** The last message of the campaign to this client, whatever became of it. */
function LastMessageCell({ candidate }: { candidate: CampaignCandidate }) {
  const message = candidate.lastMessage
  if (!message) return <span className="text-[12px] text-muted-foreground">—</span>
  const when = formatDate(message.sentAt ?? message.createdAt)
  switch (message.status) {
    case 'SENDING':
      return (
        <Group gap={4} wrap="nowrap">
          <Loader size={12} />
          <Text size="xs" c="dimmed">
            Enviando…
          </Text>
        </Group>
      )
    case 'SENT': {
      // Meta took it; only its later callbacks say the client got it.
      const delivered = !!message.deliveredAt
      return (
        <div>
          <Text size="xs" c={delivered ? 'green' : 'blue'} className="inline-flex items-center gap-1">
            <WhatsAppIcon className="size-3.5" />
            {message.readAt ? 'Leído' : delivered ? 'Entregado' : 'Enviado, sin entregar'}
          </Text>
          <Text size="xs" c="dimmed" className="font-mono tabular-nums">
            {when}
            {message.automatic && <span className="font-sans"> · automático</span>}
          </Text>
        </div>
      )
    }
    case 'MARKED':
      return (
        <div>
          <Text size="xs" c="green" className="inline-flex items-center gap-1">
            <CheckCheck className="size-3.5" />
            Contactado
          </Text>
          <Text size="xs" c="dimmed" className="font-mono tabular-nums">
            {when}
          </Text>
        </div>
      )
    case 'FAILED':
      return (
        <Tooltip label={message.error ?? 'No se pudo enviar el mensaje.'} multiline maw={320} openDelay={150}>
          <Text component="span" size="xs" c="red" className="inline-flex cursor-default items-center gap-1">
            <AlertCircle className="size-3.5" />
            {message.sentAt ? 'No se entregó' : 'No se envió'}
          </Text>
        </Tooltip>
      )
  }
}

/** Where the client's opportunity stands and who follows it. */
function OpportunityCell({ opportunity }: { opportunity: CampaignOpportunity | null | undefined }) {
  const status = opportunity?.status ?? 'NEW'
  const when =
    opportunity &&
    (status === 'WON'
      ? opportunity.wonAt
      : status === 'LOST'
        ? opportunity.lostAt
        : status === 'QUOTED'
          ? opportunity.quotedAt
          : status === 'REPLIED'
            ? opportunity.repliedAt
            : opportunity.contactedAt)
  return (
    <Stack gap={4} align="flex-start">
      <Badge variant="light" color={OPPORTUNITY_STATUS_COLORS[status]} size="sm" radius="sm">
        {OPPORTUNITY_STATUS_LABELS[status]}
        {when && status !== 'NEW' && (
          <span className="ml-1 font-mono font-normal tabular-nums opacity-80">{formatDate(when)}</span>
        )}
      </Badge>
      {opportunity?.assignedTo && (
        <Text size="xs" truncate maw="100%">
          {opportunity.assignedTo.name ?? 'Sin nombre'}
        </Text>
      )}
      {status === 'LOST' && opportunity?.lostReasonLabel && (
        <Text size="xs" c="dimmed">
          {opportunity.lostReasonLabel}
        </Text>
      )}
      {status === 'WON' && opportunity?.wonPremium != null && (
        <Text size="xs" c="dimmed">
          Prima <span className="font-mono tabular-nums">{formatPremium(opportunity.wonPremium)}</span>
        </Text>
      )}
    </Stack>
  )
}

/** The first order of a column: A to Z for names, newest first for dates; in Renovaciones, the soonest to end. */
function firstOrder(campaign: Campaign, by: CampaignSortField): CampaignSortOrder {
  if (by === 'name' || by === 'item') return 'asc'
  return by === 'date' && campaign.kind === 'renewal' ? 'asc' : 'desc'
}

/** A column header that sorts the list by it; tapping it again turns the order around. */
function SortableHead({
  label,
  by,
  sort,
  onSort,
  className,
}: {
  label: string
  by: CampaignSortField
  sort: CampaignSort | null
  onSort: (by: CampaignSortField) => void
  className?: string
}) {
  const order = sort?.by === by ? sort.order : null
  const Icon = order === 'asc' ? ArrowUp : order === 'desc' ? ArrowDown : ArrowUpDown
  return (
    <Table.Th
      className={className}
      aria-sort={order === 'asc' ? 'ascending' : order === 'desc' ? 'descending' : 'none'}
    >
      <button
        type="button"
        onClick={() => onSort(by)}
        title={`Ordenar por ${label.toLowerCase()}`}
        className={cn(
          'inline-flex items-center gap-1 tracking-wide uppercase transition-colors hover:text-foreground',
          order && 'text-foreground',
        )}
      >
        {label}
        <Icon className={order ? 'size-3.5' : 'size-3.5 opacity-40'} />
      </button>
    </Table.Th>
  )
}

/**
 * The campaign's own filters, with how many clients each choice has: coverage
 * and what the client lacks in Mejora de coberturas and Venta cruzada, the
 * reason in Bajas y anulaciones.
 */
function CampaignFilterSelect({
  campaign,
  filters,
  coverage,
  gap,
  reason,
  onCoverage,
  onGap,
  onReason,
}: {
  campaign: Campaign
  filters: CampaignCandidatesResponse['filters']
  coverage: string
  gap: string
  reason: CancellationReason | undefined
  onCoverage: (value: string) => void
  onGap: (value: string) => void
  onReason: (value: CancellationReason | undefined) => void
}) {
  const coverages = filters?.coverages ?? []
  // Keep the chosen one listed while another scope loads.
  const coverageChoices =
    coverage && !coverages.some(o => o.value === coverage) ? [{ value: coverage, count: 0 }, ...coverages] : coverages
  const gaps = filters?.gaps ?? []
  const gapChoices = gap && !gaps.some(o => o.value === gap) ? [{ value: gap, label: gap, count: 0 }, ...gaps] : gaps
  const reasons = filters?.reasons ?? []
  const reasonChoices =
    reason && !reasons.some(o => o.value === reason)
      ? [{ value: reason, label: CANCELLATION_REASON_LABELS[reason], count: 0 }, ...reasons]
      : reasons
  return (
    <div className="flex flex-col gap-2 empty:hidden sm:flex-row">
      {campaign.filters?.includes('coverage') && (
        <Select
          value={coverage || ANY}
          onChange={value => onCoverage(fromSelect(value))}
          data={[
            { value: ANY, label: 'Todas las coberturas' },
            ...coverageChoices.map(option => ({
              value: option.value,
              label: option.count ? `Cobertura ${option.value} (${option.count})` : `Cobertura ${option.value}`,
            })),
          ]}
          allowDeselect={false}
          size="sm"
          aria-label="Filtrar por cobertura"
          className="w-full min-w-0"
        />
      )}
      {campaign.filters?.includes('gap') && (gapChoices.length > 0 || gap) && (
        <Select
          value={gap || ANY}
          onChange={value => onGap(fromSelect(value))}
          data={[
            { value: ANY, label: 'Le falta: cualquier cosa' },
            ...gapChoices.map(option => ({
              value: option.value,
              label: option.count ? `Le falta: ${option.label} (${option.count})` : `Le falta: ${option.label}`,
            })),
          ]}
          allowDeselect={false}
          size="sm"
          aria-label="Filtrar por lo que le falta"
          className="w-full min-w-0"
        />
      )}
      {campaign.filters?.includes('reason') && (
        <Select
          value={reason || ANY}
          onChange={value => onReason(REASONS.find(reason => reason === value))}
          data={[
            { value: ANY, label: 'Todos los motivos' },
            ...reasonChoices.map(option => ({
              value: option.value,
              label: option.count ? `${option.label} (${option.count})` : option.label,
            })),
          ]}
          allowDeselect={false}
          size="sm"
          aria-label="Filtrar por motivo"
          className="w-full min-w-0"
        />
      )}
    </div>
  )
}

/** The people of the office as a Select's choices. */
const personChoices = (people: TaskPerson[]) =>
  people.map(person => ({ value: String(person.id), label: person.name ?? person.email }))

/** A dialog's footer: Cancelar and the action. */
function DialogFooter({ onClose, busy, children }: { onClose: () => void; busy: boolean; children: ReactNode }) {
  return (
    <Group justify="flex-end" gap="xs" mt="lg">
      <Button type="button" variant="default" onClick={onClose} disabled={busy}>
        Cancelar
      </Button>
      {children}
    </Group>
  )
}

/** "Enviar": how many go out, and the message as the first client will read it. */
function SendDialog({
  campaign,
  candidates,
  pending,
  onConfirm,
  onClose,
}: {
  campaign: Campaign
  candidates: CampaignCandidate[]
  pending: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  const shown = useLastPresent(candidates.length > 0 ? candidates : null) ?? candidates
  const sample = shown[0]
  return (
    <Modal
      opened={candidates.length > 0}
      onClose={() => !pending && onClose()}
      closeOnClickOutside={!pending}
      closeOnEscape={!pending}
      centered
      size="lg"
      title={
        <Text fw={600}>
          {shown.length === 1 ? 'Enviar 1 mensaje por WhatsApp' : `Enviar ${shown.length} mensajes por WhatsApp`}
        </Text>
      }
    >
      <Text size="sm" c="dimmed">
        Cada cliente recibe este mensaje con sus datos. Lo que responda llega a la bandeja de Whatsapp.
      </Text>
      {sample && (
        <Paper withBorder radius="md" p="sm" mt="sm" className="bg-secondary/40">
          <Text size="sm" className="leading-relaxed whitespace-pre-wrap">
            {candidateMessage(campaign, sample)}
          </Text>
        </Paper>
      )}
      <Text size="xs" c="dimmed" mt="sm">
        Cada mensaje de campaña cuenta 2 tokens del plan del número.
      </Text>
      <DialogFooter onClose={onClose} busy={pending}>
        <Button type="button" loading={pending} onClick={onConfirm} leftSection={<Send className="size-4" />}>
          Enviar
        </Button>
      </DialogFooter>
    </Modal>
  )
}

/** "Asignar a…": one person of the office for the chosen clients, or nobody. */
function AssignDialog({
  count,
  people,
  current,
  pending,
  onConfirm,
  onClose,
}: {
  count: number
  people: TaskPerson[]
  current: number | null
  pending: boolean
  onConfirm: (assignedToId: number | null) => void
  onClose: () => void
}) {
  const [chosen, setChosen] = useState<string>(current ? String(current) : '')
  return (
    <Modal
      opened={count > 0}
      onClose={() => !pending && onClose()}
      closeOnClickOutside={!pending}
      closeOnEscape={!pending}
      centered
      title={<Text fw={600}>{count === 1 ? 'Asignar la oportunidad' : `Asignar ${count} oportunidades`}</Text>}
    >
      <Text size="sm" c="dimmed" mb="sm">
        Quien la sigue la ve en «Solo las mías» y en los resultados.
      </Text>
      <Select
        value={chosen || ANY}
        onChange={value => setChosen(fromSelect(value))}
        data={[{ value: ANY, label: 'Sin asignar' }, ...personChoices(people)]}
        allowDeselect={false}
        size="sm"
        aria-label="Asesor"
      />
      <DialogFooter onClose={onClose} busy={pending}>
        <Button
          type="button"
          loading={pending}
          onClick={() => onConfirm(chosen ? Number(chosen) : null)}
          leftSection={<UserPlus className="size-4" />}
        >
          Asignar
        </Button>
      </DialogFooter>
    </Modal>
  )
}

/** "Crear tarea": one task per chosen client for one person of the office, with a day and what to do. */
function TasksDialog({
  count,
  people,
  pending,
  onConfirm,
  onClose,
}: {
  count: number
  people: TaskPerson[]
  pending: boolean
  onConfirm: (data: { assignedToId: number; dueDate?: string; note?: string }) => void
  onClose: () => void
}) {
  const [chosen, setChosen] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [note, setNote] = useState('')
  return (
    <Modal
      opened={count > 0}
      onClose={() => !pending && onClose()}
      closeOnClickOutside={!pending}
      closeOnEscape={!pending}
      centered
      title={<Text fw={600}>{count === 1 ? 'Crear 1 tarea' : `Crear ${count} tareas`}</Text>}
    >
      <Stack gap="sm">
        <Text size="sm" c="dimmed">
          Una tarea por cliente en la sección Tareas, con sus datos y a quién llamar. Esa persona también queda a cargo
          de la oportunidad.
        </Text>
        <Select
          label="Para quién"
          placeholder="Elegí una persona"
          value={chosen || null}
          onChange={value => setChosen(value ?? '')}
          data={personChoices(people)}
          allowDeselect={false}
          size="sm"
        />
        <TextInput
          label="Para cuándo (opcional)"
          type="date"
          value={dueDate}
          onChange={e => setDueDate(e.target.value)}
          size="sm"
          classNames={{ input: 'font-mono tabular-nums' }}
        />
        <Textarea
          label="Qué hay que hacer (opcional)"
          value={note}
          onChange={e => setNote(e.target.value)}
          maxLength={1000}
          placeholder="Revisar precio, cobertura y alternativas antes de llamar…"
          minRows={3}
          autosize
          size="sm"
        />
      </Stack>
      <DialogFooter onClose={onClose} busy={pending}>
        <Button
          type="button"
          disabled={!chosen}
          loading={pending}
          onClick={() =>
            onConfirm({
              assignedToId: Number(chosen),
              ...(dueDate ? { dueDate } : {}),
              ...(note.trim() ? { note: note.trim() } : {}),
            })
          }
          leftSection={<ListTodo className="size-4" />}
        >
          Crear
        </Button>
      </DialogFooter>
    </Modal>
  )
}

type CloseMode = 'won' | 'lost' | 'note'

/** What came of one client's opportunity: won (and for how much), lost (and why), or just a note. */
function OutcomeDialog({
  mode,
  candidate,
  pending,
  onConfirm,
  onClose,
}: {
  mode: CloseMode | null
  candidate: CampaignCandidate | null
  pending: boolean
  onConfirm: (data: UpdateOpportunityRequest) => void
  onClose: () => void
}) {
  const [premium, setPremium] = useState('')
  const [reason, setReason] = useState<OpportunityLostReason>('PRICE')
  const [note, setNote] = useState(candidate?.opportunity?.note ?? '')
  const titles: Record<CloseMode, string> = {
    won: 'Marcar como ganada',
    lost: 'Marcar como perdida',
    note: 'Nota de la oportunidad',
  }
  const submit = () => {
    const trimmed = note.trim()
    if (mode === 'won') {
      const value = premium.replace(/\./g, '').replace(',', '.').trim()
      onConfirm({ status: 'WON', wonPremium: value ? Number(value) : null, ...(trimmed ? { note: trimmed } : {}) })
    } else if (mode === 'lost') onConfirm({ status: 'LOST', lostReason: reason, ...(trimmed ? { note: trimmed } : {}) })
    else onConfirm({ note: trimmed || null })
  }
  return (
    <Modal
      opened={mode !== null && candidate !== null}
      onClose={() => !pending && onClose()}
      closeOnClickOutside={!pending}
      closeOnEscape={!pending}
      centered
      title={<Text fw={600}>{mode ? titles[mode] : ''}</Text>}
    >
      <Stack gap="sm">
        <Text size="sm" c="dimmed">
          {candidate?.client.name}
          {candidate?.item ? ` · ${candidate.item}` : ''}
        </Text>
        {mode === 'won' && (
          <TextInput
            label="Prima de la venta (opcional)"
            description="Si la póliza nueva ya figura en la cartera, el sistema la toma solo."
            inputWrapperOrder={['label', 'input', 'description']}
            value={premium}
            onChange={e => setPremium(e.target.value)}
            inputMode="decimal"
            placeholder="Por ejemplo 85000"
            size="sm"
            classNames={{ input: 'font-mono tabular-nums' }}
          />
        )}
        {mode === 'lost' && (
          <Select
            label="Por qué se perdió"
            value={reason}
            onChange={value => value && setReason(value as OpportunityLostReason)}
            data={LOST_REASON_ORDER.map(value => ({ value, label: LOST_REASON_LABELS[value] }))}
            allowDeselect={false}
            size="sm"
          />
        )}
        <Textarea
          label={mode === 'note' ? 'Nota' : 'Nota (opcional)'}
          value={note}
          onChange={e => setNote(e.target.value)}
          maxLength={2000}
          placeholder="Qué dijo el cliente, qué quedó pendiente…"
          minRows={3}
          autosize
          size="sm"
        />
      </Stack>
      <DialogFooter onClose={onClose} busy={pending}>
        <Button type="button" loading={pending} onClick={submit}>
          Guardar
        </Button>
      </DialogFooter>
    </Modal>
  )
}

const STATUS_FILTERS: OpportunityFilter[] = ['none', ...OPPORTUNITY_STATUS_ORDER.filter(status => status !== 'NEW')]
const SORT_FIELDS: CampaignSortField[] = ['date', 'name', 'item', 'lastMessage']

/** The column and the direction in one value: `date-desc`. */
const SORT_PARAM: AddressParam<CampaignSort | null> = {
  name: 'orden',
  // The API's own order, which it reports back in `data.sort`.
  fallback: null,
  read: raw => {
    const [field, order] = raw.split('-')
    const by = SORT_FIELDS.find(value => value === field)
    return by && (order === 'asc' || order === 'desc') ? { by, order } : null
  },
  write: sort => sort && `${sort.by}-${sort.order}`,
}

const ADDRESS_FILTERS = {
  coverage: labelParam('cobertura'),
  reason: optionalChoice('motivo', REASONS),
  gap: labelParam('falta'),
  due: flag('para-escribir'),
  status: optionalChoice('estado', STATUS_FILTERS),
  mine: flag('mias'),
  sort: SORT_PARAM,
  page: PAGE_PARAM,
}

/** "Clientes": who the campaign finds, so the office ticks whom to write to and follows each one. */
export function CampaignClientsTab({
  campaign,
  onFound,
}: {
  campaign: Campaign
  /** Told how many clients the campaign finds in all, each time the list answers. */
  onFound?: (count: number) => void
}) {
  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput, 350)
  const [scope, setScope] = useScopeFilterState()
  // An Owner chooses the productor above the tabs and is never assigned an opportunity (no "Solo las mías").
  const { isOwner } = useRole()
  const [{ coverage, reason, gap, due, status, mine, sort, page }, setFilters] = useAddressFilters(ADDRESS_FILTERS)
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [confirmSend, setConfirmSend] = useState(false)
  const [confirmOptOut, setConfirmOptOut] = useState(false)
  // Who to assign: the ticked rows, or one row from its menu.
  const [assigning, setAssigning] = useState<number[]>([])
  const [tasking, setTasking] = useState(false)
  const [outcome, setOutcome] = useState<{ mode: CloseMode; candidate: CampaignCandidate } | null>(null)
  // The Owner's productor changes outside this tab: start again with nothing ticked.
  const scopeKey = `${scope.producerCodeId ?? ''}:${scope.phoneNumberId ?? ''}`
  const [listedScope, setListedScope] = useState(scopeKey)
  if (listedScope !== scopeKey) {
    setListedScope(scopeKey)
    setSelectedIds(new Set())
  }

  const { data, isLoading, isError, isPlaceholderData } = useCampaignCandidates(
    campaign.kind,
    {
      ...scope,
      search,
      coverage: coverage || undefined,
      reason,
      gap: gap || undefined,
      due: due || undefined,
      status,
      mine: mine || undefined,
      sort: sort?.by,
      order: sort?.order,
      page,
      pageSize: PAGE_SIZE,
    },
    campaign.plan.included,
  )
  // Not `sort`: its buttons are in the table's own header, and the one just pressed would lose the focus.
  const shown = useShownView({ scope, coverage, reason, gap, due, status, mine, page }, isPlaceholderData)
  useLastPage(page, isPlaceholderData ? undefined : data?.totalPages, last => setFilters({ page: last }))
  const { send, mark, optOut, optIn, createTasks, assign, updateOpportunity } = useCampaignActions(campaign.kind)
  const foundNow = data?.found
  useEffect(() => {
    if (foundNow !== undefined) onFound?.(foundNow)
  }, [foundNow, onFound])
  const { data: people = [] } = useTaskPeople()
  const blocked = sendBlockedReason(campaign)

  const rows = data?.data ?? []
  const total = data?.total ?? 0
  const totalPages = data?.totalPages ?? 1
  const rangeStart = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const rangeEnd = Math.min(page * PAGE_SIZE, total)

  // Only what is on screen can be acted on; a client going out right now or who said no is left alone.
  const selectable = rows.filter(row => row.lastMessage?.status !== 'SENDING' && !row.optedOut)
  const selected = selectable.filter(row => selectedIds.has(row.id))
  // Confirming clears the ticks, and that is also what closes the dialog that counts them.
  const optOutCount = useWhileOpen(selected.length, confirmOptOut)
  const allSelected = selectable.length > 0 && selected.length === selectable.length
  const ids = selected.map(row => row.id)

  const changeFilters: typeof setFilters = changes => {
    setFilters(changes)
    setSelectedIds(new Set())
  }
  const changeSearch = (value: string) => {
    setSearchInput(value)
    changeFilters({ page: 1 })
  }
  const shownSort = sort ?? data?.sort ?? null
  const changeSort = (by: CampaignSortField) =>
    changeFilters({
      sort:
        shownSort?.by === by
          ? { by, order: shownSort.order === 'asc' ? 'desc' : 'asc' }
          : { by, order: firstOrder(campaign, by) },
    })
  const filtered = !!(search || coverage || reason || gap || due || status || mine)
  const changePage = (next: number) => changeFilters({ page: next })
  const toggle = (id: number) =>
    setSelectedIds(current => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  const toggleAll = () => setSelectedIds(allSelected ? new Set() : new Set(selectable.map(row => row.id)))

  const sendSelected = () =>
    send.mutate(ids, {
      onSuccess: result => {
        toast.success(summarizeSend(result))
        setConfirmSend(false)
        setSelectedIds(new Set())
      },
      onError: error => failed(error, 'No se pudieron enviar los mensajes'),
    })
  const markSelected = () =>
    mark.mutate(ids, {
      onSuccess: result => {
        toast.success(
          result.marked === 1
            ? '1 cliente marcado como contactado'
            : `${result.marked} clientes marcados como contactados`,
        )
        setSelectedIds(new Set())
      },
      onError: error => failed(error, 'No se pudieron marcar los clientes'),
    })
  const optOutSelected = () =>
    optOut.mutate(ids, {
      onSuccess: result => {
        toast.success(
          result.optedOut === 1
            ? 'No le vamos a ofrecer más campañas a 1 cliente'
            : `No les vamos a ofrecer más campañas a ${result.optedOut} clientes`,
        )
        setConfirmOptOut(false)
        setSelectedIds(new Set())
      },
      onError: error => failed(error, 'No se pudo guardar'),
    })
  const optInRow = (candidate: CampaignCandidate) =>
    optIn.mutate([candidate.id], {
      onSuccess: () => toast.success(`${candidate.client.name} vuelve a recibir campañas`),
      onError: error => failed(error, 'No se pudo guardar'),
    })
  const createTasksFor = (task: { assignedToId: number; dueDate?: string; note?: string }) =>
    createTasks.mutate(
      { ids, ...task },
      {
        onSuccess: result => {
          const who = people.find(p => p.id === task.assignedToId)?.name ?? 'esa persona'
          toast.success(
            result.created === 1 ? `1 tarea creada para ${who}` : `${result.created} tareas creadas para ${who}`,
          )
          setTasking(false)
          setSelectedIds(new Set())
        },
        onError: error => failed(error, 'No se pudieron crear las tareas'),
      },
    )
  const assignTo = (assignedToId: number | null) =>
    assign.mutate(
      { ids: assigning, assignedToId },
      {
        onSuccess: result => {
          const who = assignedToId ? (people.find(p => p.id === assignedToId)?.name ?? 'esa persona') : 'nadie'
          toast.success(
            result.assigned === 1
              ? `1 oportunidad asignada a ${who}`
              : `${result.assigned} oportunidades asignadas a ${who}`,
          )
          setAssigning([])
          setSelectedIds(new Set())
        },
        onError: error => failed(error, 'No se pudo asignar'),
      },
    )
  const saveOutcome = (candidate: CampaignCandidate, update: UpdateOpportunityRequest) =>
    updateOpportunity.mutate(
      { targetId: candidate.id, data: update },
      {
        onSuccess: result => {
          toast.success(
            update.status === 'WON'
              ? `Oportunidad ganada: ${candidate.client.name}`
              : update.status === 'LOST'
                ? `Oportunidad perdida: ${candidate.client.name}`
                : update.status === 'CONTACTED'
                  ? `Oportunidad reabierta: ${OPPORTUNITY_STATUS_LABELS[result.status]}`
                  : 'Nota guardada',
          )
          setOutcome(null)
        },
        onError: error => failed(error, 'No se pudo guardar la oportunidad'),
      },
    )
  const assigningCurrent =
    assigning.length === 1 ? (rows.find(r => r.id === assigning[0])?.opportunity?.assignedTo?.id ?? null) : null

  if (!campaign.plan.included) {
    return (
      <PanelState
        kind="empty"
        title={
          <>
            {blocked}
            {!campaign.plan.byRole && ' El plan de cada número se elige en Facturación.'}
          </>
        }
      />
    )
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <Stack gap="xs" className="w-full sm:max-w-sm">
          <ScopeFilter value={scope} onChange={setScope} className="w-full" numbersOnly={isOwner} />
          <CampaignFilterSelect
            campaign={campaign}
            filters={data?.filters}
            coverage={coverage}
            gap={gap}
            reason={reason}
            onCoverage={value => changeFilters({ coverage: value })}
            onGap={value => changeFilters({ gap: value })}
            onReason={value => changeFilters({ reason: value })}
          />
          <Group gap="xs" wrap="nowrap">
            <Select
              value={status || ANY}
              onChange={value => changeFilters({ status: STATUS_FILTERS.find(status => status === value) })}
              data={[
                { value: ANY, label: 'Todos los estados' },
                ...OPPORTUNITY_STATUS_ORDER.map(value => ({
                  value: value === 'NEW' ? 'none' : value,
                  label: OPPORTUNITY_STATUS_LABELS[value],
                })),
              ]}
              allowDeselect={false}
              size="sm"
              aria-label="Filtrar por estado"
              className="min-w-0 flex-1"
            />
            {!isOwner && (
              <Checkbox
                size="xs"
                label="Solo las mías"
                checked={mine}
                onChange={e => changeFilters({ mine: e.currentTarget.checked })}
                className="shrink-0"
              />
            )}
          </Group>
          <Checkbox
            size="xs"
            label="Para escribir ahora"
            checked={due}
            onChange={e => changeFilters({ due: e.currentTarget.checked })}
            wrapperProps={{ title: 'Solo quienes todavía no fueron contactados o tienen un seguimiento pendiente' }}
          />
          <TextInput
            value={searchInput}
            onChange={e => changeSearch(e.target.value)}
            placeholder="Buscar nombre, DNI, patente…"
            leftSection={<Search className="size-4" />}
            size="sm"
          />
        </Stack>
        <Group gap="xs">
          <Tooltip label={blocked} disabled={!blocked} multiline maw={320} openDelay={150}>
            <span>
              <Button
                type="button"
                size="xs"
                disabled={selected.length === 0 || !!blocked || send.isPending}
                onClick={() => setConfirmSend(true)}
                leftSection={<Send className="size-3.5" />}
              >
                Enviar
                <CountSuffix value={selected.length} />
              </Button>
            </span>
          </Tooltip>
          <Button
            type="button"
            size="xs"
            variant="default"
            disabled={selected.length === 0}
            loading={mark.isPending}
            onClick={markSelected}
            leftSection={<CheckCheck className="size-3.5" />}
          >
            Ya lo contactamos
            <CountSuffix value={selected.length} />
          </Button>
          <Button
            type="button"
            size="xs"
            variant="default"
            disabled={selected.length === 0 || assign.isPending}
            onClick={() => setAssigning(ids)}
            leftSection={<UserPlus className="size-3.5" />}
          >
            Asignar a…
            <CountSuffix value={selected.length} />
          </Button>
          <Button
            type="button"
            size="xs"
            variant="default"
            disabled={selected.length === 0 || selected.length > MAX_TASKS || createTasks.isPending}
            onClick={() => setTasking(true)}
            title={selected.length > MAX_TASKS ? `Hasta ${MAX_TASKS} tareas por vez` : undefined}
            leftSection={<ListTodo className="size-3.5" />}
          >
            Crear tarea
            <CountSuffix value={selected.length} />
          </Button>
          <Button
            type="button"
            size="xs"
            variant="default"
            disabled={selected.length === 0 || optOut.isPending}
            onClick={() => setConfirmOptOut(true)}
            leftSection={<UserX className="size-3.5" />}
          >
            No escribirle más
            <CountSuffix value={selected.length} />
          </Button>
        </Group>
      </div>

      <Crossfade swapKey={listState({ isLoading, isError, isEmpty: rows.length === 0 })}>
        <Crossfade swapKey={shown.key}>
          <Paper withBorder radius="md" className="overflow-hidden">
            <Table.ScrollContainer minWidth={760} className="table-fold">
              <Table fz={13} verticalSpacing={8} horizontalSpacing="xs" highlightOnHover>
                <Table.Thead className="bg-secondary/40">
                  <Table.Tr className="text-[11px] tracking-wide whitespace-nowrap text-muted-foreground uppercase [&>th]:font-medium">
                    <Table.Th w={44} pl="md">
                      <Checkbox
                        size="xs"
                        checked={allSelected}
                        disabled={selectable.length === 0}
                        onChange={toggleAll}
                        aria-label="Elegir todos los clientes de la página"
                      />
                    </Table.Th>
                    <SortableHead label="Cliente" by="name" sort={shownSort} onSort={changeSort} />
                    <SortableHead label="Bien" by="item" sort={shownSort} onSort={changeSort} />
                    <SortableHead
                      label="Motivo"
                      by="date"
                      sort={shownSort}
                      onSort={changeSort}
                      className="hidden md:table-cell fold:hidden"
                    />
                    <SortableHead label="Último mensaje" by="lastMessage" sort={shownSort} onSort={changeSort} />
                    <Table.Th className="fold:hidden">Seguimiento</Table.Th>
                    <Table.Th w={44} className="fold:hidden" />
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody className={isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
                  {isLoading &&
                    Array.from({ length: 6 }).map((_, i) => (
                      <Table.Tr key={i}>
                        <Table.Td pl="md" />
                        <Table.Td>
                          <Skeleton h={14} w={144} radius="sm" />
                          <Skeleton h={12} w={96} radius="sm" mt={6} />
                        </Table.Td>
                        <Table.Td>
                          <Skeleton h={16} w={128} radius="sm" />
                        </Table.Td>
                        <Table.Td className="hidden md:table-cell">
                          <Skeleton h={16} w={112} radius="sm" />
                        </Table.Td>
                        <Table.Td>
                          <Skeleton h={16} w={80} radius="sm" />
                        </Table.Td>
                        <Table.Td>
                          <Skeleton h={16} w={96} radius="sm" />
                        </Table.Td>
                        <Table.Td />
                      </Table.Tr>
                    ))}

                  {isError && (
                    <Table.Tr>
                      <Table.Td colSpan={COLUMNS} p={0}>
                        <PanelState kind="error" bare title="No se pudieron cargar los clientes de la campaña." />
                      </Table.Td>
                    </Table.Tr>
                  )}

                  {!isLoading && !isError && rows.length === 0 && (
                    <Table.Tr>
                      <Table.Td colSpan={COLUMNS} p={0}>
                        <PanelState
                          kind="empty"
                          bare
                          title={
                            filtered
                              ? 'No se encontraron clientes con esa búsqueda o filtro.'
                              : 'Por ahora la campaña no encuentra a quién escribirle.'
                          }
                        />
                      </Table.Td>
                    </Table.Tr>
                  )}

                  {!isLoading &&
                    rows.map(row => {
                      const canTick = row.lastMessage?.status !== 'SENDING' && !row.optedOut
                      const closed = row.opportunity?.status === 'WON' || row.opportunity?.status === 'LOST'
                      const isSelected = selectedIds.has(row.id)
                      return (
                        <Table.Tr
                          key={row.id}
                          bg={isSelected ? 'var(--mantine-primary-color-light)' : undefined}
                          className="align-top fold:[--fold-columns:auto_minmax(0,1fr)_auto]"
                        >
                          <Table.Td pl="md" className="fold:row-span-2 fold:self-start">
                            <Checkbox
                              size="xs"
                              mt={2}
                              checked={isSelected}
                              disabled={!canTick}
                              onChange={() => toggle(row.id)}
                              aria-label={`Elegir a ${row.client.name}`}
                            />
                          </Table.Td>
                          <Table.Td maw={220}>
                            <Text size="sm" fw={500} truncate>
                              {row.client.name}
                            </Text>
                            <Text size="xs" c="dimmed" truncate className="font-mono tabular-nums">
                              {[row.client.dni && `DNI ${row.client.dni}`, row.client.phone]
                                .filter(Boolean)
                                .join(' · ') || 'Sin datos de contacto'}
                            </Text>
                            {row.optedOut && (
                              <Badge
                                variant="light"
                                color="gray"
                                size="sm"
                                radius="sm"
                                tt="none"
                                mt={4}
                                leftSection={<Ban className="size-3" />}
                              >
                                {row.optedOutBy === 'client' ? 'Pidió no recibir más mensajes' : 'No quiere recibir'}
                              </Badge>
                            )}
                          </Table.Td>
                          <Table.Td maw={220} className="fold:order-1">
                            <Text size="sm" truncate>
                              {row.item}
                            </Text>
                            <Text size="xs" c="dimmed" truncate className="md:hidden fold:block">
                              {row.detail}
                            </Text>
                          </Table.Td>
                          <Table.Td maw={260} className="hidden md:table-cell fold:hidden">
                            <Text size="xs">{row.detail}</Text>
                            {row.producerCode && (
                              <Text size="xs" c="dimmed">
                                Código <span className="font-mono tabular-nums">{row.producerCode.code}</span>
                              </Text>
                            )}
                            {row.customerReason && (
                              <Text size="xs" mt={2} truncate title={row.customerReason}>
                                El cliente dijo: «{row.customerReason}»
                              </Text>
                            )}
                            {row.opportunity?.note && (
                              <Text
                                size="xs"
                                c="dimmed"
                                mt={2}
                                className="flex items-start gap-1 truncate"
                                title={row.opportunity.note}
                              >
                                <StickyNote className="mt-0.5 size-3 shrink-0" />
                                <span className="truncate">{row.opportunity.note}</span>
                              </Text>
                            )}
                          </Table.Td>
                          <Table.Td
                            className={
                              row.lastMessage || row.auto || row.followUp
                                ? 'fold:order-2 fold:col-span-2 fold:col-start-2'
                                : 'fold:hidden'
                            }
                          >
                            <LastMessageCell candidate={row} />
                            <AutoPlanNote candidate={row} />
                            <FollowUpBadge candidate={row} />
                          </Table.Td>
                          <Table.Td maw={180} className="fold:order-1 fold:justify-self-end fold:text-right">
                            <OpportunityCell opportunity={row.opportunity} />
                          </Table.Td>
                          <Table.Td pr="xs" className="fold:justify-self-end">
                            <Menu position="bottom-end" withinPortal>
                              <Menu.Target>
                                <ActionIcon
                                  variant="subtle"
                                  color="gray"
                                  aria-label={`Seguimiento de ${row.client.name}`}
                                >
                                  <MoreVertical className="size-4" />
                                </ActionIcon>
                              </Menu.Target>
                              <Menu.Dropdown miw={176}>
                                <Menu.Item
                                  leftSection={<UserPlus className="size-4" />}
                                  onClick={() => setAssigning([row.id])}
                                >
                                  Asignar a…
                                </Menu.Item>
                                {!closed && (
                                  <Menu.Item
                                    leftSection={<Trophy className="size-4" />}
                                    onClick={() => setOutcome({ mode: 'won', candidate: row })}
                                  >
                                    Marcar como ganada…
                                  </Menu.Item>
                                )}
                                {!closed && (
                                  <Menu.Item
                                    leftSection={<XCircle className="size-4" />}
                                    onClick={() => setOutcome({ mode: 'lost', candidate: row })}
                                  >
                                    Marcar como perdida…
                                  </Menu.Item>
                                )}
                                {closed && (
                                  <Menu.Item
                                    leftSection={<RotateCcw className="size-4" />}
                                    onClick={() => saveOutcome(row, { status: 'CONTACTED' })}
                                  >
                                    Reabrir
                                  </Menu.Item>
                                )}
                                <Menu.Item
                                  leftSection={<StickyNote className="size-4" />}
                                  onClick={() => setOutcome({ mode: 'note', candidate: row })}
                                >
                                  {row.opportunity?.note ? 'Editar la nota…' : 'Nota…'}
                                </Menu.Item>
                                {row.optedOut && (
                                  <Menu.Item leftSection={<Undo2 className="size-4" />} onClick={() => optInRow(row)}>
                                    Volver a escribirle
                                  </Menu.Item>
                                )}
                              </Menu.Dropdown>
                            </Menu>
                          </Table.Td>
                        </Table.Tr>
                      )
                    })}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          </Paper>
        </Crossfade>

        {!isLoading && !isError && total > 0 && (
          <Group justify="space-between" gap="sm" mt="sm">
            <Text size="xs" c="dimmed">
              Mostrando{' '}
              <span className="font-mono font-medium text-foreground tabular-nums">
                {rangeStart}–{rangeEnd}
              </span>{' '}
              de <span className="font-mono font-medium text-foreground tabular-nums">{total}</span>{' '}
              {total === 1 ? 'cliente' : 'clientes'}
            </Text>
            {totalPages > 1 && (
              <Group gap="xs">
                <Button
                  type="button"
                  size="xs"
                  variant="default"
                  disabled={page <= 1}
                  onClick={() => changePage(Math.max(1, page - 1))}
                  leftSection={<ChevronLeft className="size-4" />}
                >
                  Anterior
                </Button>
                <Text size="xs" c="dimmed">
                  Página <span className="font-mono font-medium text-foreground tabular-nums">{page}</span> de{' '}
                  <span className="font-mono tabular-nums">{totalPages}</span>
                </Text>
                <Button
                  type="button"
                  size="xs"
                  variant="default"
                  disabled={page >= totalPages}
                  onClick={() => changePage(Math.min(totalPages, page + 1))}
                  rightSection={<ChevronRight className="size-4" />}
                >
                  Siguiente
                </Button>
              </Group>
            )}
          </Group>
        )}
      </Crossfade>

      <SendDialog
        campaign={campaign}
        candidates={confirmSend ? selected : []}
        pending={send.isPending}
        onConfirm={sendSelected}
        onClose={() => setConfirmSend(false)}
      />

      {assigning.length > 0 && (
        <AssignDialog
          count={assigning.length}
          people={people}
          current={assigningCurrent}
          pending={assign.isPending}
          onConfirm={assignTo}
          onClose={() => setAssigning([])}
        />
      )}

      {tasking && (
        <TasksDialog
          count={selected.length}
          people={people}
          pending={createTasks.isPending}
          onConfirm={createTasksFor}
          onClose={() => setTasking(false)}
        />
      )}

      {outcome && (
        <OutcomeDialog
          key={`${outcome.mode}-${outcome.candidate.id}`}
          mode={outcome.mode}
          candidate={outcome.candidate}
          pending={updateOpportunity.isPending}
          onConfirm={update => saveOutcome(outcome.candidate, update)}
          onClose={() => setOutcome(null)}
        />
      )}

      <Modal
        opened={confirmOptOut}
        onClose={() => !optOut.isPending && setConfirmOptOut(false)}
        closeOnClickOutside={!optOut.isPending}
        closeOnEscape={!optOut.isPending}
        withCloseButton={false}
        centered
        title={
          <Text fw={600}>
            {optOutCount === 1 ? 'No escribirle más a 1 cliente' : `No escribirles más a ${optOutCount} clientes`}
          </Text>
        }
      >
        <Text size="sm" c="dimmed">
          No les vamos a ofrecer ninguna campaña más. Los avisos de rechazos y de pólizas vencidas no cambian.
        </Text>
        <DialogFooter onClose={() => setConfirmOptOut(false)} busy={optOut.isPending}>
          <Button type="button" loading={optOut.isPending} onClick={optOutSelected}>
            No escribirles más
          </Button>
        </DialogFooter>
      </Modal>
    </>
  )
}
