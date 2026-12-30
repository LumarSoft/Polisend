'use client'

import { useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import {
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Coins,
  Handshake,
  Landmark,
  Lock,
  Pencil,
  Plus,
  Receipt,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  ActionIcon,
  Anchor,
  Badge,
  Button,
  Checkbox,
  Group,
  Paper,
  SimpleGrid,
  Skeleton,
  Stack,
  Table,
  Tabs,
  Text,
  TextInput,
} from '@mantine/core'
import { ApiError } from '@/lib/api-client'
import type {
  BillingNumber,
  CatalogPlan,
  PlatformBillingOrganization,
  PlatformBillingTotals,
  PlanOffer,
} from '@/types/api/billing'
import { useBillingOverview, usePlatformBilling, usePlatformPlans, usePlanActions } from '../hooks/use-billing'
import { useRole } from '../hooks/use-role'
import { numberLabel } from '../lib/number-label'
import { tokens } from '../lib/tokens'
import { hasSharedZones, ownerGroupsOf, type BillingOwnerGroup } from '../lib/platform-billing-groups'
import { PlanLimitActions } from './plan-limit-actions'
import { ConsumptionBar, PlanSelect } from './billing-number-parts'
import { HEAD_ROW, int, MonthPicker, NUM, thisMonth, TokensHint, usd } from './billing-ui'
import { BillingByAdminTab } from './billing-by-admin-tab'
import { LiquidacionTab } from './liquidacion-tab'
import { NetworkUsageView } from './network-usage-view'
import { RequirePrincipal } from './require-principal'
import { Crossfade, listState } from './crossfade'
import { useLastPresent } from '../hooks/use-last-present'
import { useShownView } from '../hooks/use-shown-view'
import { PageContainer, PageHeader, PanelState, StatStrip, type Stat } from './panel-ui'
import { TabsList } from './tabs-list'
import { Modal } from './panel-modal'
import { useUrlTab } from '../hooks/use-address'
import { useMonthFilter } from '../hooks/use-month-filter'

const price = (n: number) => (n === 0 ? 'Gratis' : usd(n))
const day = (iso: string) => new Date(iso).toLocaleDateString('es-AR', { day: 'numeric', month: 'numeric' })

function failed(error: unknown, fallback: string) {
  toast.error(error instanceof ApiError && error.status < 500 ? error.message : fallback)
}

// ─── Number card (admin and SuperAdmin) ───────────────────────────────────────

function NumberCard({ row, plans, canAssign }: { row: BillingNumber; plans: PlanOffer[]; canAssign: boolean }) {
  const planLabel = row.plan.trial
    ? `Prueba · ${tokens(row.plan.includedMessages)} gratis`
    : `${row.plan.name} · ${tokens(row.plan.includedMessages)}`
  return (
    <Paper withBorder radius="md" p="md">
      <Stack gap="md">
        <div className="min-w-0">
          <Group gap="xs">
            <Text fz={14} fw={600} className="font-mono tracking-wide tabular-nums">
              {numberLabel(row)}
            </Text>
            {!row.isActive && (
              <Badge variant="light" color="gray" size="sm" radius="sm">
                Inactivo
              </Badge>
            )}
            {row.plan.trial && (
              <Badge variant="light" color="green" size="sm" radius="sm" leftSection={<Sparkles className="size-3" />}>
                Prueba
              </Badge>
            )}
            {row.upgraded && (
              <Badge
                variant="light"
                color="violet"
                size="sm"
                radius="sm"
                leftSection={<ArrowUpRight className="size-3" />}
              >
                Subió de plan
              </Badge>
            )}
          </Group>
          <Text size="xs" c="dimmed" mt={2}>
            {row.responsibleCode ? `Productor ${row.responsibleCode.code}` : 'Sin productor responsable'}
          </Text>
        </div>

        {canAssign && <PlanSelect row={row} plans={plans} />}

        <Group justify="space-between" align="baseline" gap="sm" wrap="nowrap">
          <Text size="xs" c="dimmed" tt="uppercase" fw={500} lts="0.06em">
            Plan del mes
          </Text>
          <Text fz={13.5} fw={600} ta="right">
            {planLabel}
          </Text>
        </Group>

        <ConsumptionBar row={row} />

        <PlanLimitActions row={row} />

        <div className="flex flex-col gap-1.5 border-t border-line-2 pt-3 text-[12.5px] text-muted-foreground">
          {row.movedUpAt && (
            <span className="flex items-start gap-1.5">
              <ArrowUpRight className="mt-0.5 size-3.5 shrink-0 text-ember-2" />
              Pasó a {row.plan.name} el <span className="font-mono tabular-nums">{day(row.movedUpAt)}</span>.
            </span>
          )}
          {!row.limit?.paused && (
            <span className="flex items-start gap-1.5">
              <TrendingUp className="mt-0.5 size-3.5 shrink-0 text-ember-2" />
              {row.nextPlan ? (
                <span>
                  Al llegar a los {tokens(row.includedMessages)}, el bot y el asistente se pausan y se puede pasar a{' '}
                  <Text span inherit fw={500} c="var(--mantine-color-text)">
                    {row.nextPlan.name}
                  </Text>{' '}
                  ({tokens(row.nextPlan.messages)}).
                </span>
              ) : (
                <span>Todavía no hay planes.</span>
              )}
            </span>
          )}
        </div>
      </Stack>
    </Paper>
  )
}

function ConsumptionTab({ canAssign }: { canAssign: boolean }) {
  const [period, setPeriod] = useMonthFilter()
  const { data, isLoading, isError, isPlaceholderData } = useBillingOverview(period)
  const shown = useShownView({ period }, isPlaceholderData)
  const numbers = data?.numbers ?? []
  const largest = data?.plans.filter(plan => !plan.isTrial).at(-1)

  return (
    <>
      <Group justify="space-between" align="flex-end" gap="md" mb="md">
        <MonthPicker value={period} onChange={setPeriod} />
        <TokensHint />
      </Group>
      <Crossfade swapKey={listState({ isLoading, isError, isEmpty: numbers.length === 0 })}>
        {isLoading && <PanelState kind="loading" skeleton="cards" />}
        {isError && <PanelState kind="error" title="No se pudo cargar la facturación." />}
        {!isLoading && !isError && numbers.length === 0 && (
          <PanelState kind="empty" title="No hay números de WhatsApp a tu nombre todavía." />
        )}
        {numbers.length > 0 && data && (
          <Crossfade swapKey={shown.key}>
            <SimpleGrid
              cols={{ base: 1, md: 2 }}
              spacing="sm"
              className={isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}
            >
              {numbers.map(row => (
                <NumberCard
                  key={row.id}
                  row={row}
                  plans={data.plans}
                  canAssign={canAssign && shown.view.period === thisMonth()}
                />
              ))}
            </SimpleGrid>
          </Crossfade>
        )}
        {largest && data && (
          <Text size="xs" c="dimmed" mt="md">
            Pasado el plan {largest.name}, se pueden sumar de a {tokens(data.blockMessages)} por mes.
          </Text>
        )}
      </Crossfade>
    </>
  )
}

// ─── Catalog, read-only (SuperAdmin) ───────────────────────────────────────────

function OfferTab() {
  const { data, isLoading } = useBillingOverview()
  const plans = data?.plans ?? []
  return (
    <>
      <Text size="sm" c="dimmed" maw={576} mb="md">
        Los planes los define Polisend. Elegís el plan de cada número en Consumo o en Por administrador. Cuando un
        número llega a los tokens de su plan, el bot y el asistente se pausan y te avisamos para que elijas si pasa al
        plan siguiente.
      </Text>
      <TokensHint className="mb-4" />
      <Paper withBorder radius="md" className="overflow-hidden">
        <Table fz={13} verticalSpacing={8} horizontalSpacing="xs" highlightOnHover>
          <Table.Thead className="bg-secondary/40">
            <Table.Tr className={HEAD_ROW}>
              <Table.Th pl="md">Plan</Table.Th>
              <Table.Th ta="right" pr="md">
                Tokens por mes
              </Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {isLoading && (
              <Table.Tr>
                <Table.Td colSpan={2} pl="md">
                  <Skeleton h={16} w={160} />
                </Table.Td>
              </Table.Tr>
            )}
            {plans.map(plan => (
              <Table.Tr key={plan.id}>
                <Table.Td pl="md" fw={500}>
                  {plan.name}
                  {plan.isTrial && (
                    <Text span size="xs" c="dimmed" fw={400} ml="xs">
                      primer mes de una cuenta nueva
                    </Text>
                  )}
                </Table.Td>
                <Table.Td ta="right" pr="md" c="dimmed" className={NUM}>
                  {int(plan.messages)}
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Paper>
    </>
  )
}

// ─── Catalog editor (owner) ────────────────────────────────────────────────────

interface PlanValues {
  name: string
  messages: number
  priceUsd: number
  isTrial: boolean
}

function PlanDialog({
  plan,
  pending,
  onSave,
  onClose,
}: {
  plan: CatalogPlan | null
  pending: boolean
  onSave: (values: PlanValues) => void
  onClose: () => void
}) {
  const [name, setName] = useState(plan?.name ?? '')
  const [messages, setMessages] = useState(plan ? String(plan.messages) : '')
  const [priceUsd, setPriceUsd] = useState(plan ? String(plan.priceUsd) : '')
  const [isTrial, setIsTrial] = useState(plan?.isTrial ?? false)
  const size = Number(messages)
  const amount = isTrial ? 0 : Number(priceUsd)
  const sizeOk = Number.isInteger(size) && size > 0
  const priceOk = isTrial || (priceUsd.trim() !== '' && Number.isFinite(amount) && amount >= 0)
  const valid = name.trim().length > 0 && sizeOk && priceOk
  const perToken = sizeOk && priceOk && amount > 0 ? amount / size : null
  return (
    <Modal
      opened
      onClose={onClose}
      centered
      size="sm"
      title={<Text fw={600}>{plan ? 'Editar plan' : 'Nuevo plan'}</Text>}
    >
      <Text size="sm" c="dimmed" mb="md">
        Lo usan todas las organizaciones, que lo ven en tokens y nunca su precio. El precio puede ser 0.
      </Text>
      <Stack gap="sm">
        <TextInput
          id="plan-name"
          label="Nombre"
          value={name}
          maxLength={60}
          onChange={e => setName(e.currentTarget.value)}
          placeholder="Inicial"
          size="sm"
        />
        <TextInput
          id="plan-messages"
          label="Tokens por mes"
          type="number"
          min={1}
          step={50}
          value={messages}
          onChange={e => setMessages(e.currentTarget.value)}
          placeholder="500"
          size="sm"
          classNames={{ input: 'font-mono tabular-nums' }}
        />
        <TextInput
          id="plan-price"
          label="Precio por mes (USD)"
          type="number"
          min={0}
          step={0.5}
          value={isTrial ? '0' : priceUsd}
          disabled={isTrial}
          onChange={e => setPriceUsd(e.currentTarget.value)}
          placeholder="25"
          size="sm"
          classNames={{ input: 'font-mono tabular-nums' }}
          description={
            perToken !== null ? (
              <span className="font-mono tabular-nums">
                USD {perToken.toLocaleString('es-AR', { maximumFractionDigits: 4 })} por token
              </span>
            ) : undefined
          }
          inputWrapperOrder={['label', 'input', 'description', 'error']}
        />
        <Paper withBorder radius="md" px="sm" py={10} className="bg-secondary/40">
          <Checkbox
            size="xs"
            checked={isTrial}
            onChange={e => setIsTrial(e.currentTarget.checked)}
            label={
              <Text span size="xs" c="dimmed">
                <Text span inherit fw={500} c="var(--mantine-color-text)">
                  Plan de prueba.
                </Text>{' '}
                Gratis, para el primer mes de los números de una cuenta nueva. Solo puede haber uno activo.
              </Text>
            }
          />
        </Paper>
      </Stack>
      <Group justify="flex-end" gap="xs" mt="lg">
        <Button variant="default" onClick={onClose}>
          Cancelar
        </Button>
        <Button
          disabled={!valid}
          loading={pending}
          onClick={() => onSave({ name: name.trim(), messages: size, priceUsd: amount, isTrial })}
        >
          Guardar
        </Button>
      </Group>
    </Modal>
  )
}

/** Its own chunk: only the Developer's browser downloads it. */
const RealCostsTab = dynamic(() => import('./real-costs-tab').then(m => m.RealCostsTab), {
  ssr: false,
  loading: () => <Skeleton h={104} radius="md" />,
})

/** The Developer's too, in a chunk of its own. */
const ProjectionTab = dynamic(() => import('./projection-tab').then(m => m.ProjectionTab), {
  ssr: false,
  loading: () => <Skeleton h={104} radius="md" />,
})

/** The platform's catalog: the Developer edits it, its partner only reads it (`readOnly`). */
function PlatformPlansTab({ readOnly = false }: { readOnly?: boolean }) {
  const { data, isLoading } = usePlatformPlans()
  const { createPlan, updatePlan, removePlan } = usePlanActions()
  const [editing, setEditing] = useState<CatalogPlan | null>(null)
  const [creating, setCreating] = useState(false)
  const [retiring, setRetiring] = useState<CatalogPlan | null>(null)
  const shownRetiring = useLastPresent(retiring)
  const plans = data?.plans ?? []

  const save = (values: PlanValues) => {
    const done = (message: string) => () => {
      toast.success(message)
      setEditing(null)
      setCreating(false)
    }
    if (editing) {
      updatePlan.mutate(
        { id: editing.id, data: values },
        { onSuccess: done('Plan actualizado'), onError: error => failed(error, 'No se pudo guardar el plan') },
      )
    } else {
      createPlan.mutate(values, {
        onSuccess: done('Plan agregado'),
        onError: error => failed(error, 'No se pudo crear el plan'),
      })
    }
  }
  const toggle = (plan: CatalogPlan) =>
    updatePlan.mutate(
      { id: plan.id, data: { isActive: !plan.isActive } },
      { onError: error => failed(error, 'No se pudo cambiar el plan') },
    )
  const retire = () => {
    if (!retiring) return
    removePlan.mutate(retiring.id, {
      onSuccess: () => {
        toast.success('Plan retirado')
        setRetiring(null)
      },
      onError: error => failed(error, 'No se pudo retirar el plan'),
    })
  }

  return (
    <>
      <Group justify="space-between" align="center" gap="sm" mb="md">
        <Text size="sm" c="dimmed" maw={576}>
          El catálogo de toda la plataforma: lo usan todas las organizaciones y lo muestra la landing, siempre en tokens
          (1 mensaje = 1 token, un mensaje de campaña = 2, una respuesta del asistente del panel = 1) y sin precio. El
          SuperAdmin o el Owner eligen el plan de cada número. Al llegar al límite, el bot del número y el asistente del
          panel se pausan hasta que la organización lo pase al plan siguiente o empiece el mes. Pasado el plan más
          grande, se suman bloques de {int(data?.blockMessages ?? 1000)} tokens al precio por token de ese plan.
          {!readOnly && (
            <>
              {' '}
              Qué funciones incluye cada plan se elige en{' '}
              <Anchor component={Link} href="/admin/funciones" inherit fw={500}>
                Funciones por plan
              </Anchor>
              .
            </>
          )}
        </Text>
        {!readOnly && (
          <Button size="xs" onClick={() => setCreating(true)} leftSection={<Plus className="size-3.5" />}>
            Nuevo plan
          </Button>
        )}
      </Group>

      <Paper withBorder radius="md" className="overflow-hidden">
        <Table fz={13} verticalSpacing={8} horizontalSpacing="xs" highlightOnHover>
          <Table.Thead className="bg-secondary/40">
            <Table.Tr className={HEAD_ROW}>
              <Table.Th pl="md">Plan</Table.Th>
              <Table.Th ta="right">Tokens</Table.Th>
              <Table.Th ta="right">Precio</Table.Th>
              <Table.Th ta="right" className="hidden sm:table-cell">
                Por token
              </Table.Th>
              <Table.Th>Estado</Table.Th>
              {!readOnly && (
                <Table.Th ta="right" pr="md">
                  Acciones
                </Table.Th>
              )}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {isLoading &&
              Array.from({ length: 3 }).map((_, i) => (
                <Table.Tr key={i}>
                  <Table.Td pl="md" colSpan={6}>
                    <Skeleton h={16} />
                  </Table.Td>
                </Table.Tr>
              ))}
            {!isLoading && plans.length === 0 && (
              <Table.Tr>
                <Table.Td colSpan={6} ta="center" py="xl" c="dimmed">
                  {readOnly ? 'Todavía no hay planes.' : 'Todavía no hay planes. Creá el primero.'}
                </Table.Td>
              </Table.Tr>
            )}
            {plans.map(plan => (
              <Table.Tr key={plan.id} className={plan.isActive ? '' : 'opacity-60'}>
                <Table.Td pl="md" fw={500}>
                  <Group gap="xs">
                    {plan.name}
                    {plan.isTrial && (
                      <Badge
                        variant="light"
                        color="green"
                        size="sm"
                        radius="sm"
                        leftSection={<Sparkles className="size-3" />}
                      >
                        Prueba
                      </Badge>
                    )}
                  </Group>
                </Table.Td>
                <Table.Td ta="right" c="dimmed" className={NUM}>
                  {int(plan.messages)}
                </Table.Td>
                <Table.Td ta="right" fw={600} className={NUM}>
                  {price(plan.priceUsd)}
                </Table.Td>
                <Table.Td ta="right" c="dimmed" className={`hidden sm:table-cell ${NUM}`}>
                  {plan.priceUsd > 0
                    ? `USD ${(plan.priceUsd / plan.messages).toLocaleString('es-AR', { maximumFractionDigits: 4 })}`
                    : '—'}
                </Table.Td>
                <Table.Td>
                  {readOnly ? (
                    <Badge variant="light" color={plan.isActive ? 'green' : 'gray'} size="sm" radius="sm">
                      {plan.isActive ? 'Activo' : 'Apagado'}
                    </Badge>
                  ) : (
                    <Button
                      size="compact-xs"
                      radius="xl"
                      variant="light"
                      color={plan.isActive ? 'green' : 'gray'}
                      onClick={() => toggle(plan)}
                    >
                      {plan.isActive ? 'Activo' : 'Apagado'}
                    </Button>
                  )}
                </Table.Td>
                {!readOnly && (
                  <Table.Td pr="md">
                    <Group gap={4} justify="flex-end" wrap="nowrap">
                      <ActionIcon
                        variant="subtle"
                        color="gray"
                        onClick={() => setEditing(plan)}
                        aria-label="Editar"
                        title="Editar"
                      >
                        <Pencil className="size-4" />
                      </ActionIcon>
                      <ActionIcon
                        variant="subtle"
                        color="red"
                        onClick={() => setRetiring(plan)}
                        aria-label="Retirar"
                        title="Retirar"
                      >
                        <Trash2 className="size-4" />
                      </ActionIcon>
                    </Group>
                  </Table.Td>
                )}
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Paper>

      {(creating || editing) && (
        <PlanDialog
          key={editing?.id ?? 'new'}
          plan={editing}
          pending={createPlan.isPending || updatePlan.isPending}
          onSave={save}
          onClose={() => {
            setCreating(false)
            setEditing(null)
          }}
        />
      )}

      <Modal
        opened={retiring !== null}
        onClose={() => !removePlan.isPending && setRetiring(null)}
        closeOnClickOutside={!removePlan.isPending}
        closeOnEscape={!removePlan.isPending}
        withCloseButton={false}
        centered
        title={<Text fw={600}>Retirar el plan {shownRetiring?.name}</Text>}
      >
        <Text size="sm" c="dimmed">
          Deja de ofrecerse y sus números pasan al plan pago más chico. Podés volver a crearlo cuando quieras.
        </Text>
        <Group justify="flex-end" gap="xs" mt="lg">
          <Button variant="default" onClick={() => setRetiring(null)} disabled={removePlan.isPending}>
            Cancelar
          </Button>
          <Button color="red" onClick={retire} loading={removePlan.isPending}>
            Retirar
          </Button>
        </Group>
      </Modal>
    </>
  )
}

// ─── Dashboard (Developer and its partner) ─────────────────────────────────────────────────────

/** Per message: the bot's, the office's and notices at one rate, campaign messages at another (PlatformBilling.messageCost). */
type MessageCost = { messageUsd: number; campaignMessageUsd: number } | null

/** USD with up to four decimals, for a per-message rate. */
const rate = (n: number) => `USD ${n.toLocaleString('es-AR', { maximumFractionDigits: 4 })}`

/** An amount the API could not compute (null: no cost rate, or no partner terms) shows as "—". */
const money = (n: number | null | undefined) => (n === null || n === undefined ? '—' : usd(n))

/** A margin: green, red when negative, grey when unknown. */
const marginColor = (n: number | null | undefined) =>
  n === null || n === undefined ? 'dimmed' : n < 0 ? 'red' : 'green'

/** The Tablero's six columns, the same for an Owner, a zone, an organization and a number. */
function MoneyCells({ totals }: { totals: PlatformBillingTotals }) {
  return (
    <>
      <Table.Td ta="right" c="dimmed" className={NUM}>
        {int(totals.settledTokens)}
      </Table.Td>
      <Table.Td ta="right" c="dimmed" className={NUM}>
        {int(totals.planTokens)}
      </Table.Td>
      <Table.Td ta="right" c="dimmed" className={NUM}>
        {money(totals.costUsd)}
      </Table.Td>
      <Table.Td ta="right" fw={600} c={marginColor(totals.marginUsd)} className={NUM}>
        {money(totals.marginUsd)}
      </Table.Td>
      <Table.Td ta="right" c={marginColor(totals.lumarsoftMarginUsd)} className={NUM}>
        {money(totals.lumarsoftMarginUsd)}
      </Table.Td>
      <Table.Td ta="right" pr="md" c={marginColor(totals.nicoMarginUsd)} className={NUM}>
        {money(totals.nicoMarginUsd)}
      </Table.Td>
    </>
  )
}

const COLUMNS = 7

const numbersHint = (count: number) => (count === 1 ? '1 número' : `${int(count)} números`)

/** Left padding of an organization row and of its numbers, by how deep the Tablero nests it. */
const ORG_INDENT = {
  flat: { org: 'pl-3', number: 'pl-10' },
  owner: { org: 'pl-8', number: 'pl-15' },
  zone: { org: 'pl-13', number: 'pl-20' },
} as const

function OrganizationRows({
  org,
  indent = 'flat',
}: {
  org: PlatformBillingOrganization
  /** Under an Owner group ("Sin zona") or under one of its zones. */
  indent?: keyof typeof ORG_INDENT
}) {
  const [open, setOpen] = useState(false)
  const Chevron = open ? ChevronDown : ChevronRight
  return (
    <>
      <Table.Tr className="cursor-pointer" onClick={() => setOpen(!open)}>
        <Table.Td className={ORG_INDENT[indent].org}>
          <span className="flex items-start gap-1.5">
            <Chevron className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <span className="flex flex-col">
              <Group component="span" gap={6}>
                <Text span fw={500} fz={13.5}>
                  {org.name}
                </Text>
                {!org.isActive && (
                  <Badge component="span" variant="light" color="gray" size="sm" radius="sm">
                    Inactiva
                  </Badge>
                )}
              </Group>
              <Text span size="xs" c="dimmed" className="font-mono tabular-nums">
                {numbersHint(org.numbers.length)}
              </Text>
            </span>
          </span>
        </Table.Td>
        <MoneyCells totals={org.totals} />
      </Table.Tr>
      {open &&
        org.numbers.map(n => (
          <Table.Tr key={n.id} className="bg-secondary/30">
            <Table.Td className={ORG_INDENT[indent].number}>
              <span className="font-mono whitespace-nowrap tabular-nums">{numberLabel(n)}</span>
              <Text size="xs" c="dimmed">
                {n.plan.trial ? 'Prueba' : n.plan.name}
                {n.responsibleCode && ` · ${n.responsibleCode.code}`}
                {n.upgraded && ' · subió de plan'}
                {n.paused && ' · asistente en pausa'}
              </Text>
            </Table.Td>
            <MoneyCells totals={n} />
          </Table.Tr>
        ))}
    </>
  )
}

type OrganizationsById = Map<number, PlatformBillingOrganization>

/** The month's organizations with these ids (a zone's, an Owner's), skipping any it does not list. */
function organizationsOf(ids: number[], byId: OrganizationsById): PlatformBillingOrganization[] {
  return ids.flatMap(id => byId.get(id) ?? [])
}

function numbersOf(organizations: PlatformBillingOrganization[]): number {
  return organizations.reduce((sum, org) => sum + org.numbers.length, 0)
}

function GroupRow({
  label,
  hint,
  open,
  onToggle,
  totals,
  zone = false,
}: {
  label: string
  hint: string
  open: boolean
  onToggle: () => void
  totals: PlatformBillingTotals
  /** A zone (second level) rather than an Owner. */
  zone?: boolean
}) {
  const Chevron = open ? ChevronDown : ChevronRight
  return (
    <Table.Tr className={`cursor-pointer ${zone ? '' : 'bg-secondary/50 hover:bg-secondary/60'}`} onClick={onToggle}>
      <Table.Td className={zone ? 'pl-8' : 'pl-3'}>
        <span className="flex items-start gap-1.5">
          <Chevron className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <span className="flex flex-col">
            <Text span fz={zone ? 13.5 : 14} fw={zone ? 500 : 600}>
              {label}
            </Text>
            <Text span size="xs" c="dimmed">
              {hint}
            </Text>
          </span>
        </span>
      </Table.Td>
      <MoneyCells totals={totals} />
    </Table.Tr>
  )
}

const organizationsHint = (count: number) => (count === 1 ? '1 organización' : `${int(count)} organizaciones`)

function ZoneRows({ zone, byId }: { zone: BillingOwnerGroup['zones'][number]; byId: OrganizationsById }) {
  const [open, setOpen] = useState(true)
  const organizations = organizationsOf(zone.organizationIds, byId)
  return (
    <>
      <GroupRow
        zone
        label={zone.name}
        hint={`${organizationsHint(zone.totals.organizations)} · ${numbersHint(numbersOf(organizations))}`}
        open={open}
        onToggle={() => setOpen(!open)}
        totals={zone.totals}
      />
      {open && organizations.map(org => <OrganizationRows key={org.id} org={org} indent="zone" />)}
    </>
  )
}

/** An Owner (or "Sin Owner", or "Sin zona") with its zones, open by default. */
function OwnerRows({ group, byId }: { group: BillingOwnerGroup; byId: OrganizationsById }) {
  const [open, setOpen] = useState(true)
  const organizations = organizationsOf(
    group.zones.flatMap(zone => zone.organizationIds),
    byId,
  )
  const zonesHint = group.flat ? null : group.zones.length === 1 ? '1 zona' : `${group.zones.length} zonas`
  return (
    <>
      <GroupRow
        label={group.name}
        hint={[
          group.email,
          zonesHint,
          organizationsHint(group.totals.organizations),
          numbersHint(numbersOf(organizations)),
        ]
          .filter(Boolean)
          .join(' · ')}
        open={open}
        onToggle={() => setOpen(!open)}
        totals={group.totals}
      />
      {open &&
        (group.flat
          ? organizations.map(org => <OrganizationRows key={org.id} org={org} indent="owner" />)
          : group.zones.map(zone => <ZoneRows key={zone.id ?? 'none'} zone={zone} byId={byId} />))}
    </>
  )
}

/** A KPI's amount in red when it is negative, in green when `good` says so. */
function toned(text: string, tone?: 'good' | 'bad') {
  if (!tone) return text
  return (
    <Text span inherit c={tone === 'good' ? 'green' : 'red'}>
      {text}
    </Text>
  )
}

function PlatformDashboardTab() {
  const [period, setPeriod] = useMonthFilter()
  const { data, isLoading, isError } = usePlatformBilling(period)
  const totals = data?.totals
  const cost: MessageCost = data?.messageCost ?? null
  // Owner → Zona → Organización → Número; an API older than the zones lists the organizations.
  const ownerGroups = data ? ownerGroupsOf(data) : null
  const byId: OrganizationsById = new Map((data?.organizations ?? []).map(org => [org.id, org]))
  const unsplit = totals !== undefined && totals.lumarsoftMarginUsd === null

  const stats: Stat[] = totals
    ? [
        {
          key: 'billed',
          label: 'Facturado',
          value: usd(totals.billedUsd),
          hint: `${int(totals.activeNumbers)} números activos · ${int(totals.upgradedNumbers)} subieron de plan · ${int(totals.pausedNumbers ?? 0)} en pausa`,
          icon: Receipt,
        },
        {
          key: 'cost',
          label: 'Costo Lumarsoft',
          value: money(totals.costUsd),
          hint: cost
            ? `${int(totals.settledTokens)} tokens usados de ${int(totals.planTokens)} de los planes`
            : 'Sin costo por token configurado',
          icon: Coins,
          color: 'gray',
        },
        {
          key: 'margin',
          label: 'Margen de ganancia',
          value: toned(
            money(totals.marginUsd),
            totals.marginUsd === null ? undefined : totals.marginUsd < 0 ? 'bad' : 'good',
          ),
          hint: 'Facturado menos el costo Lumarsoft',
          icon: TrendingUp,
          color: 'green',
        },
        {
          key: 'lumarsoft',
          label: 'Margen Lumarsoft',
          value: toned(
            money(totals.lumarsoftMarginUsd),
            totals.lumarsoftMarginUsd !== null && totals.lumarsoftMarginUsd < 0 ? 'bad' : undefined,
          ),
          hint: unsplit ? 'Falta la parte de Nico en la API' : 'Su parte del margen de ganancia',
          icon: Landmark,
          color: 'blue',
        },
        {
          key: 'nico',
          label: 'Margen Nico',
          value: toned(
            money(totals.nicoMarginUsd),
            totals.nicoMarginUsd !== null && totals.nicoMarginUsd < 0 ? 'bad' : undefined,
          ),
          hint: unsplit ? 'Falta la parte de Nico en la API' : 'Su parte del margen de ganancia',
          icon: Handshake,
          color: 'teal',
        },
      ]
    : []

  return (
    <>
      <Group justify="space-between" align="flex-end" gap="md" mb="md">
        <MonthPicker value={period} onChange={setPeriod} />
        <Text size="xs" c="dimmed" maw={448}>
          {!data
            ? null
            : cost
              ? `Cada mensaje del bot, de la oficina o de un aviso, y cada respuesta del asistente del panel, es 1 token y cuesta ${rate(cost.messageUsd)}; cada mensaje de campaña son 2 tokens y cuesta ${rate(cost.campaignMessageUsd)}. El margen de ganancia es lo facturado por el plan menos ese costo, y se reparte entre Lumarsoft y Nico como en la Liquidación.`
              : 'El costo por token no está configurado en la API (PARTNER_COST_PER_MESSAGE_USD): no se calculan el costo ni los márgenes.'}
        </Text>
      </Group>
      {data?.closed && (
        <Text size="xs" c="dimmed" mb="md" className="flex items-center gap-1.5">
          <Lock className="size-3.5 shrink-0" />
          {data.backfilled
            ? 'Mes cerrado después de terminar: se calculó con los planes del día en que se cerró.'
            : 'Mes cerrado: se muestra como quedó el 1 del mes siguiente.'}
        </Text>
      )}
      <Crossfade swapKey={listState({ isLoading, isError })}>
        {isError && <PanelState kind="error" title="No se pudo cargar el tablero." className="mb-4" />}

        {isLoading || !totals ? <Skeleton h={104} radius="md" mb="md" /> : <StatStrip stats={stats} className="mb-4" />}

        {data && hasSharedZones(data) && (
          <Text size="xs" c="dimmed" mb="sm">
            Una zona con más de un Owner aparece debajo de cada uno: los totales de arriba la cuentan una sola vez.
          </Text>
        )}
        <Paper withBorder radius="md" className="overflow-hidden">
          <Table.ScrollContainer minWidth={920}>
            <Table fz={13} verticalSpacing={8} horizontalSpacing="xs" highlightOnHover>
              <Table.Thead className="bg-secondary/40">
                <Table.Tr className={HEAD_ROW}>
                  <Table.Th pl="md">
                    {ownerGroups ? 'Owner · Zona · Organización · Número' : 'Organización · Número'}
                  </Table.Th>
                  <Table.Th ta="right">Tokens usados</Table.Th>
                  <Table.Th ta="right">Tokens del plan</Table.Th>
                  <Table.Th ta="right">Costo Lumarsoft</Table.Th>
                  <Table.Th ta="right">Margen de ganancia</Table.Th>
                  <Table.Th ta="right">Margen Lumarsoft</Table.Th>
                  <Table.Th ta="right" pr="md">
                    Margen Nico
                  </Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {isLoading && (
                  <Table.Tr>
                    <Table.Td colSpan={COLUMNS} pl="md">
                      <Skeleton h={16} />
                    </Table.Td>
                  </Table.Tr>
                )}
                {data?.organizations.length === 0 && (
                  <Table.Tr>
                    <Table.Td colSpan={COLUMNS} ta="center" py="xl" c="dimmed">
                      No hay organizaciones.
                    </Table.Td>
                  </Table.Tr>
                )}
                {data && data.organizations.length > 0 && ownerGroups
                  ? ownerGroups.map(group => <OwnerRows key={group.key} group={group} byId={byId} />)
                  : data?.organizations.map(org => <OrganizationRows key={org.id} org={org} />)}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        </Paper>
      </Crossfade>
    </>
  )
}

// ─── Main view ─────────────────────────────────────────────────────────────────

type BillingTab = 'consumo' | 'administradores' | 'planes' | 'costos' | 'tablero' | 'liquidacion' | 'proyeccion'

export function FacturacionView() {
  const { isOwner } = useRole()
  // The Owner's Facturación is its whole network's: every zone, principal and productor, with "Todos" at each level.
  return isOwner ? <NetworkUsageView variant="billing" /> : <PrincipalBillingView />
}

/**
 * The platform's billing at an address of its own, for a SuperAdmin that is also the partner: `/admin/facturacion` is
 * its organization's. The shell keeps everybody else out of it, and the API answers them 403.
 */
export function PlatformBillingView() {
  return <PrincipalBillingView platform />
}

/**
 * The platform's billing (the Developer, and its partner without the real costs), or a principal's plans and consumption
 * (SuperAdmin, Admin). `platform` shows the first to whoever has both.
 */
function PrincipalBillingView({ platform = false }: { platform?: boolean }) {
  const { isDeveloper, seesMoney: moneyRole, canManageOrg, isAdmin, isLoading: roleLoading } = useRole()
  const seesMoney = moneyRole || platform
  // `?tab=` (the assistant's links) or the role's first tab.
  const [tab, setTab] = useUrlTab<BillingTab | 'auto'>(
    ['consumo', 'administradores', 'planes', 'costos', 'tablero', 'liquidacion', 'proyeccion'],
    'auto',
  )
  // A tab of the other side (an office link to Consumo opened by the Developer, a Tablero link opened by an office)
  // falls back to the role's first tab: the money tabs only ever render for the Developer and
  // its partner, and Costos reales and Proyección only for the Developer.
  const roleTabs: BillingTab[] = isDeveloper
    ? ['costos', 'tablero', 'liquidacion', 'proyeccion', 'planes']
    : seesMoney
      ? ['tablero', 'liquidacion', 'planes']
      : canManageOrg
        ? ['consumo', 'administradores', 'planes']
        : ['consumo']
  const current: BillingTab = tab !== 'auto' && roleTabs.includes(tab) ? tab : roleTabs[0]

  if (!roleLoading && !seesMoney && !canManageOrg && !isAdmin) {
    return (
      <PageContainer>
        <PanelState kind="empty" icon={Lock} title="Acceso restringido." />
      </PageContainer>
    )
  }

  return (
    <PageContainer>
      <PageHeader
        title={platform ? 'Facturación de la plataforma' : 'Facturación'}
        icon={Receipt}
        description={
          isDeveloper
            ? 'Lo que se factura a cada organización, lo que cuesta, cómo se reparte el margen y el catálogo de planes. Las organizaciones ven sus planes en tokens, nunca un precio.'
            : seesMoney
              ? 'Lo que se factura a cada organización contra el costo Lumarsoft de sus tokens, cómo se reparte el margen y el catálogo de planes. Las organizaciones ven sus planes en tokens, nunca un precio.'
              : 'Cada número tiene un plan de tokens por mes: cada mensaje que envía el asistente, la oficina desde el panel o un aviso cuenta 1 token, cada mensaje de campaña 2 y cada respuesta del asistente del panel 1. Cuando un número llega al límite de su plan, el bot y el asistente del panel se pausan y elegís si pasa al siguiente.'
        }
      />

      <RequirePrincipal showFilter={false}>
        {(seesMoney || canManageOrg) && (
          <Tabs value={current} onChange={v => v && setTab(v as BillingTab)} mb="lg">
            <TabsList>
              {seesMoney ? (
                <>
                  {isDeveloper && (
                    <Tabs.Tab value="costos" data-help="facturacion-costos-reales">
                      Costos reales
                    </Tabs.Tab>
                  )}
                  <Tabs.Tab value="tablero">Tablero</Tabs.Tab>
                  <Tabs.Tab value="liquidacion">Liquidación</Tabs.Tab>
                  {isDeveloper && (
                    <Tabs.Tab value="proyeccion" data-help="facturacion-proyeccion">
                      Proyección
                    </Tabs.Tab>
                  )}
                </>
              ) : (
                <>
                  <Tabs.Tab value="consumo">Consumo</Tabs.Tab>
                  <Tabs.Tab value="administradores">Por administrador</Tabs.Tab>
                </>
              )}
              <Tabs.Tab value="planes">Planes</Tabs.Tab>
            </TabsList>
          </Tabs>
        )}

        <Crossfade swapKey={roleLoading ? 'loading' : current}>
          {roleLoading ? (
            <PanelState kind="loading" skeleton="rows" />
          ) : seesMoney ? (
            current === 'costos' ? (
              <RealCostsTab />
            ) : current === 'proyeccion' ? (
              <ProjectionTab />
            ) : current === 'planes' ? (
              <PlatformPlansTab readOnly={!isDeveloper} />
            ) : current === 'liquidacion' ? (
              <LiquidacionTab />
            ) : (
              <PlatformDashboardTab />
            )
          ) : current === 'planes' && canManageOrg ? (
            <OfferTab />
          ) : current === 'administradores' && canManageOrg ? (
            <BillingByAdminTab />
          ) : (
            <ConsumptionTab canAssign={canManageOrg} />
          )}
        </Crossfade>
      </RequirePrincipal>
    </PageContainer>
  )
}
