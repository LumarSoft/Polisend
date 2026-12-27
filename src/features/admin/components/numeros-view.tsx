'use client'

import { useState, type FormEvent } from 'react'
import { AlertTriangle, Bot, Coins, Phone, Plus, PowerOff, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Group,
  Input,
  Modal,
  Paper,
  Select,
  Skeleton,
  Stack,
  Table,
  Text,
  TextInput,
} from '@mantine/core'
import { BranchNameField } from './branch-name-field'
import { ConectarWhatsapp } from './conectar-whatsapp'
import type { AdminPhoneNumber } from '@/types/api/phone-numbers'
import { useRole } from '../hooks/use-role'
import { useProducerCodes } from '../hooks/use-producer-codes'
import { useOwnProducerCodes } from '../hooks/use-own-producer-codes'
import { usePhoneNumbers, usePhoneNumberMutations } from '../hooks/use-phone-numbers'
import { useNumberAssistant } from '../hooks/use-number-assistant'
import { numberLabel } from '../lib/number-label'
import { NumberAssistantSheet } from './number-assistant-sheet'
import { numberSetupFrom } from './number-setup-fields'
import { useLastPresent } from '../hooks/use-last-present'
import { useLinkedId } from '../hooks/use-panel-link'
import { useTenantQueriesEnabled } from '../hooks/use-tenant-queries'
import { NetworkFilter } from './network-filter'
import { RequirePrincipal } from './require-principal'
import { TokensHint } from './billing-ui'
import { BotCodesPicker, botCodeIds, botCodesLabel } from './bot-codes-picker'
import { Crossfade, listState } from './crossfade'
import { PageContainer, PageHeader, PanelState, StatStrip } from './panel-ui'

const int = (n: number) => n.toLocaleString('es-AR')

/** The Select's value for a number without a responsible code. */
const UNASSIGNED = 'none'

const formatMoment = (iso: string) =>
  new Date(iso).toLocaleString('es-AR', {
    timeZone: 'America/Argentina/Cordoba',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

/** What happened to each dropped number and what to do, above the reconnect button. */
function DisconnectedNotice({ numbers }: { numbers: AdminPhoneNumber[] }) {
  return (
    <Alert
      variant="light"
      color="red"
      radius="md"
      mb="md"
      icon={<AlertTriangle className="size-4" />}
      title={
        <Text component="h2" fz={14} fw={600}>
          WhatsApp desconectado
        </Text>
      }
    >
      <ul className="flex flex-col gap-1 text-[13px] text-ink-3">
        {numbers.map(n => (
          <li key={n.id}>
            <span className="font-medium text-ink">{numberLabel(n)}</span> se desconectó el{' '}
            <span className="font-mono tabular-nums">{formatMoment(n.disconnectedAt as string)}</span>. Motivo:{' '}
            {n.disconnectReasonLabel ?? n.disconnectReason}.
          </li>
        ))}
      </ul>
      <Text size="sm" c="dimmed" mt="xs">
        Mientras tanto el bot no recibe ni responde mensajes y lo que se envíe desde el panel no llega. Con el celular
        de WhatsApp Business a mano, tocá <span className="font-medium text-ink">Reconectar número</span> y seguí los
        pasos de Meta. No hace falta darlo de baja: se conservan el consumo del mes, los chats y los códigos. No uses
        “Conectar” ni “Añadir número” en el Administrador de WhatsApp de Meta: saca el número de la app del celular.
      </Text>
    </Alert>
  )
}

/**
 * A connected number still on a permission that lapses (and has not lapsed yet). Since 19/12/2026 Meta issues
 * permissions that never expire (`connectionExpiresAt` null), so one Reconectar takes a number off this list for good.
 */
function expiresSoon(n: AdminPhoneNumber, now: number): boolean {
  if (n.disconnectedAt || !n.isActive || !n.connectionExpiresAt) return false
  return Date.parse(n.connectionExpiresAt) > now
}

/** When each number stops working for the platform, and how to renew it before. */
function ExpiringNotice({ numbers }: { numbers: AdminPhoneNumber[] }) {
  return (
    <Alert
      variant="light"
      color="yellow"
      radius="md"
      mb="md"
      icon={<AlertTriangle className="size-4" />}
      title={
        <Text component="h2" fz={14} fw={600}>
          Renová la conexión con WhatsApp
        </Text>
      }
    >
      <ul className="flex flex-col gap-1 text-[13px] text-ink-3">
        {numbers.map(n => (
          <li key={n.id}>
            <span className="font-medium text-ink">{numberLabel(n)}</span> vence el{' '}
            <span className="font-mono tabular-nums">{formatMoment(n.connectionExpiresAt as string)}</span>
          </li>
        ))}
      </ul>
      <Text size="sm" c="dimmed" mt="xs">
        Estos números tienen el permiso de Meta de 60 días: cuando vence, el bot no recibe ni responde mensajes hasta
        que se reconecte, aunque en WhatsApp el número siga bien. Reconectá cada uno una vez con{' '}
        <span className="font-medium text-ink">Reconectar número</span> y aceptá en la ventana de Meta: la conexión
        nueva ya no vence. Normalmente no pide escanear el código QR y no se pierden chats, consumo ni configuración.
      </Text>
    </Alert>
  )
}

/**
 * Meta's signup with the branch and the assistant asked first. Reconnecting a number Meta dropped (or whose
 * connection lapses), the form comes filled with what that number answers with today, so the office does not retype
 * it and nothing it had is lost. With several to reconnect, the office picks which one first.
 */
function ConnectNumber({
  dropped,
  responsibleProducerCodeId,
}: {
  dropped: AdminPhoneNumber[]
  responsibleProducerCodeId?: number
}) {
  const [pickedId, setPickedId] = useState<number | null>(null)
  const only = dropped.length === 1 ? dropped[0] : (dropped.find(n => n.id === pickedId) ?? dropped[0] ?? null)
  const { data } = useNumberAssistant(only?.id ?? null)
  const initial =
    only && data?.id === only.id ? { branchName: data.branchName ?? '', setup: numberSetupFrom(data) } : undefined
  return (
    <div className="flex flex-col gap-3">
      {dropped.length > 1 && (
        <Select
          id="reconnect-number"
          data-help="reconnect-number"
          label="Número a reconectar"
          description="Elegí el mismo número en la ventana de Meta. Después seguí con el próximo."
          w="fit-content"
          miw={260}
          allowDeselect={false}
          value={only ? String(only.id) : null}
          onChange={value => value && setPickedId(Number(value))}
          data={dropped.map(n => ({ value: String(n.id), label: numberLabel(n) }))}
        />
      )}
      <ConectarWhatsapp
        // Remounted once the number's data arrives, so the form starts filled.
        key={initial ? `reconnect-${only?.id}` : 'connect'}
        initial={initial}
        responsibleProducerCodeId={responsibleProducerCodeId}
        label={dropped.length > 0 ? 'Reconectar número' : undefined}
      />
    </div>
  )
}

/**
 * An admin connects numbers for their own codes: the API bills the number to the
 * code they pick here (their only one when they have a single code).
 */
function AdminConnect({ dropped }: { dropped: AdminPhoneNumber[] }) {
  const codes = useOwnProducerCodes()
  const [picked, setPicked] = useState<number | undefined>()
  const responsible = picked ?? codes[0]?.id

  if (codes.length === 0) {
    return (
      <Text size="sm" c="dimmed">
        Tu usuario no tiene códigos de productor asignados. Pedile al SuperAdmin que te asigne uno para conectar
        números.
      </Text>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {codes.length > 1 ? (
        <Select
          id="connect-code"
          label="Código responsable"
          w="fit-content"
          miw={260}
          allowDeselect={false}
          value={responsible != null ? String(responsible) : null}
          onChange={value => value && setPicked(Number(value))}
          data={codes.map(c => ({
            value: String(c.id),
            label: `${c.code}${c.holderName ? ` · ${c.holderName}` : ''}`,
          }))}
        />
      ) : (
        <Text size="sm" c="dimmed">
          El número queda a cargo de tu código{' '}
          <span className="font-mono font-medium text-ink tabular-nums">{codes[0].code}</span>.
        </Text>
      )}
      <ConnectNumber dropped={dropped} responsibleProducerCodeId={responsible} />
    </div>
  )
}

function NumberForm({ existing, onDone }: { existing: AdminPhoneNumber | null; onDone: () => void }) {
  const isEdit = !!existing
  const { data: codes } = useProducerCodes()
  const { create, update } = usePhoneNumberMutations()

  const [phoneNumberId, setPhoneNumberId] = useState(existing?.phoneNumberId ?? '')
  const [number, setNumber] = useState(existing?.number ?? '')
  const [branchName, setBranchName] = useState(existing?.branchName ?? '')
  const [responsible, setResponsible] = useState<number | undefined>(existing?.responsibleCode?.id)
  // The codes the bot answers for. A number with no code at all answers for every one (as a new one does), so it
  // comes all checked: giving it a responsible code then keeps it answering for all, not only for that code.
  const [picked, setPicked] = useState<number[] | null>(existing ? botCodeIds(existing) : null)
  const answered = picked ?? (codes ?? []).filter(c => c.isActive).map(c => c.id)

  const pending = create.isPending || update.isPending

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const body = {
      branchName: branchName.trim(),
      responsibleProducerCodeId: responsible,
      servedCodeIds: answered.filter(id => id !== responsible),
    }
    if (isEdit) {
      update.mutate(
        { id: existing.id, data: { number, ...body } },
        {
          onSuccess: () => {
            toast.success('Número actualizado')
            onDone()
          },
          onError: () => toast.error('No se pudo guardar.'),
        },
      )
    } else {
      create.mutate(
        { phoneNumberId, number, ...body },
        {
          onSuccess: () => {
            toast.success('Número registrado')
            onDone()
          },
          onError: () => toast.error('No se pudo registrar (¿id de Meta repetido?).'),
        },
      )
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <Stack gap="md">
        <TextInput
          id="meta-id"
          label="Meta phone_number_id"
          required
          withAsterisk={false}
          disabled={isEdit}
          placeholder="p.ej. 552431122334455"
          value={phoneNumberId}
          onChange={e => setPhoneNumberId(e.target.value)}
          inputWrapperOrder={['label', 'input', 'description', 'error']}
          description="El id que Meta envía en el webhook (no el número visible)."
          classNames={{ input: 'font-mono tabular-nums' }}
        />

        <TextInput
          id="display"
          label="Número visible"
          required
          withAsterisk={false}
          placeholder="+54 9 11 5555-5555"
          value={number}
          onChange={e => setNumber(e.target.value)}
          classNames={{ input: 'font-mono tabular-nums' }}
        />

        <BranchNameField id="number-form-branch" required number={number} value={branchName} onChange={setBranchName} />

        <Select
          label="Código responsable (facturación)"
          description="El código al que se factura. El bot siempre responde por él."
          allowDeselect={false}
          value={responsible != null ? String(responsible) : UNASSIGNED}
          onChange={value => setResponsible(value && value !== UNASSIGNED ? Number(value) : undefined)}
          data={[
            { value: UNASSIGNED, label: '— Sin asignar —' },
            ...(codes ?? []).map(c => ({
              value: String(c.id),
              label: `${c.code}${c.holderName ? ` · ${c.holderName}` : ''}`,
            })),
          ]}
        />

        <Input.Wrapper
          label="El bot responde por"
          description="Los asegurados de estos códigos que le escriban a este número. A uno de otro código el bot no lo encuentra en la cartera. Lo que se ve en el panel no cambia."
        >
          <div className="mt-2">
            {codes ? (
              <BotCodesPicker codes={codes} value={answered} onChange={setPicked} responsibleId={responsible} />
            ) : (
              <Skeleton h={160} radius="md" />
            )}
          </div>
        </Input.Wrapper>

        <Group justify="flex-end" gap="xs" mt="xs">
          <Button type="button" variant="default" onClick={onDone}>
            Cancelar
          </Button>
          <Button type="submit" disabled={!codes} loading={pending}>
            {isEdit ? 'Guardar' : 'Registrar'}
          </Button>
        </Group>
      </Stack>
    </form>
  )
}

export function NumerosView() {
  const { canManageOrg, isAdmin, isLoading: roleLoading } = useRole()
  const canView = canManageOrg || isAdmin
  const currentMonth = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Cordoba' }).slice(0, 7)
  const [period, setPeriod] = useState(currentMonth)
  // Nothing loads while an Owner's zone change left it without a principal (RequirePrincipal shows why).
  const tenantEnabled = useTenantQueriesEnabled()
  const { data: numbers, isLoading, isError } = usePhoneNumbers(canView && tenantEnabled, period)
  const { remove } = usePhoneNumberMutations()
  // Every code of the principal, to tell a number that answers for all of them.
  const { data: orgCodes } = useProducerCodes(canManageOrg && tenantEnabled)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<AdminPhoneNumber | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AdminPhoneNumber | null>(null)
  const shownDeleteTarget = useLastPresent(deleteTarget)
  const [assistantId, setAssistantId] = useState<number | null>(null)
  const [assistantOpen, setAssistantOpen] = useState(false)
  // Read once per visit: the renewal window is counted in days.
  const [now] = useState(() => Date.now())
  // ?numero=ID (the assistant's links) opens that number's assistant.
  const clearLinkedNumber = useLinkedId('numero', id => {
    setAssistantId(id)
    setAssistantOpen(true)
  })

  if (!roleLoading && !canView) {
    return (
      <PageContainer>
        <PanelState
          kind="empty"
          icon={Phone}
          title="Acceso restringido"
          hint="Tu usuario no tiene acceso a los números."
          className="mt-10"
        />
      </PageContainer>
    )
  }

  // Each number's tokens of the month (the API's `messages`); plans are in Facturación.
  const totalMessages = (numbers ?? []).reduce((sum, n) => sum + n.usage.messages, 0)
  const disconnected = (numbers ?? []).filter(n => n.disconnectedAt)
  // Renewing ahead is the same Reconectar, offered while nothing is down.
  // Soonest first: the reconnect picker starts on the one that lapses next.
  const expiring =
    disconnected.length > 0
      ? []
      : (numbers ?? [])
          .filter(n => expiresSoon(n, now))
          .sort((a, b) => Date.parse(a.connectionExpiresAt as string) - Date.parse(b.connectionExpiresAt as string))
  const toReconnect = disconnected.length > 0 ? disconnected : expiring
  const columns = canManageOrg ? 5 : 4

  return (
    <PageContainer>
      <PageHeader
        title="Números y consumo"
        icon={Phone}
        description={
          canManageOrg
            ? 'Números de WhatsApp, código responsable y consumo del mes: tokens y uso de la IA.'
            : 'Los números de WhatsApp a tu cargo y los tokens que usaron en el mes.'
        }
        actions={
          <>
            {/* An Owner's Zona › Principal: the numbers are the whole principal's. */}
            <NetworkFilter showProducer={false} />
            {canManageOrg && tenantEnabled && (
              <Button
                size="sm"
                leftSection={<Plus className="size-4" />}
                onClick={() => {
                  setEditing(null)
                  setDialogOpen(true)
                }}
              >
                Registrar número
              </Button>
            )}
          </>
        }
      />

      <RequirePrincipal showFilter={false}>
        {/* Embedded Signup leaves the number connected and subscribed to the
          webhooks with nothing typed by hand. "Registrar número" (SuperAdmin) is
          for numbers that already exist in Meta. An admin connects numbers for
          their own codes. */}
        {canView && (
          <Paper
            withBorder
            radius="md"
            p="md"
            mb="md"
            className={
              disconnected.length > 0
                ? 'border-destructive/40'
                : expiring.length > 0
                  ? 'border-amber-500/40 dark:border-amber-400/40'
                  : undefined
            }
          >
            {disconnected.length > 0 ? (
              <DisconnectedNotice numbers={disconnected} />
            ) : expiring.length > 0 ? (
              <ExpiringNotice numbers={expiring} />
            ) : (
              <div className="mb-4">
                <Text component="h2" fz={14} fw={600}>
                  Conectar un número desde Meta
                </Text>
                <Text size="sm" c="dimmed" mt={4}>
                  Abre el alta de Meta y deja el número listo para recibir mensajes. El número sigue funcionando en la
                  app de WhatsApp Business del celular.
                  {canManageOrg &&
                    ' El bot del número nuevo responde por todos los códigos: en Editar elegís por cuáles.'}
                </Text>
              </div>
            )}
            {canManageOrg ? <ConnectNumber dropped={toReconnect} /> : <AdminConnect dropped={toReconnect} />}
          </Paper>
        )}

        <Group align="flex-end" gap="md" mb="md">
          <TextInput
            id="billing-period"
            label="Mes de consumo"
            type="month"
            value={period}
            max={currentMonth}
            onChange={event => {
              if (event.target.value) setPeriod(event.target.value)
            }}
            w={192}
            classNames={{ input: 'font-mono tabular-nums' }}
          />
          <div className="flex min-w-0 flex-1 flex-col gap-1 max-sm:basis-full">
            <Text size="sm" c="dimmed">
              Cuenta cada mensaje que envía el asistente, la oficina desde el panel o un aviso. Los planes están en
              Facturación.
            </Text>
            <TokensHint />
          </div>
        </Group>
        {isError && <PanelState kind="error" title="No se pudo cargar el consumo de este mes." className="mb-4" />}
        {period < '2026-10' && (
          <Text size="sm" c="dimmed" mb="md">
            El conteo de tokens y consultas a la IA comienza con la actualización de octubre. Los meses anteriores
            conservan el consumo registrado.
          </Text>
        )}
        <StatStrip
          className="mb-4"
          stats={[
            {
              key: 'tokens',
              label: 'Tokens del mes',
              value: numbers && !isError ? int(totalMessages) : '—',
              hint: `${period} (${canManageOrg ? 'todos los números' : 'tus números'})`,
              icon: Coins,
            },
          ]}
        />

        <Crossfade swapKey={listState({ isLoading, isError: !isLoading && !numbers, isEmpty: numbers?.length === 0 })}>
          <Paper withBorder radius="md" className="overflow-hidden">
            <Table.ScrollContainer minWidth={canManageOrg ? 920 : 760} className="table-fold">
              <Table fz={13} verticalSpacing={8} horizontalSpacing="xs" highlightOnHover>
                <Table.Thead className="bg-secondary/40">
                  <Table.Tr className="text-[11px] tracking-wide whitespace-nowrap text-muted-foreground uppercase [&>th]:font-medium">
                    <Table.Th pl="md">Número</Table.Th>
                    <Table.Th>Responsable</Table.Th>
                    <Table.Th>Tokens del mes</Table.Th>
                    {canManageOrg && <Table.Th>Uso de IA</Table.Th>}
                    <Table.Th w={96} pr="md" />
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {isLoading && (
                    <Table.Tr>
                      <Table.Td colSpan={columns} p={0}>
                        <PanelState kind="loading" skeleton="rows" title="Cargando números…" />
                      </Table.Td>
                    </Table.Tr>
                  )}

                  {numbers && numbers.length === 0 && (
                    <Table.Tr>
                      <Table.Td colSpan={columns} p={0}>
                        <PanelState
                          kind="empty"
                          bare
                          icon={Phone}
                          title={
                            canManageOrg
                              ? 'Todavía no hay números registrados.'
                              : 'Todavía no tenés números a tu cargo.'
                          }
                        />
                      </Table.Td>
                    </Table.Tr>
                  )}

                  {numbers?.map(n => (
                    <Table.Tr key={n.id} className="align-top">
                      <Table.Td pl="md" className="fold:col-span-2">
                        <div className="flex min-w-[260px] flex-col fold:min-w-0">
                          <Text size="sm" fw={500}>
                            {numberLabel(n)}
                          </Text>
                          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                            {n.phoneNumberId}
                          </span>
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {n.disconnectedAt && (
                              <Badge
                                variant="light"
                                color="red"
                                size="sm"
                                radius="sm"
                                title={n.disconnectReasonLabel ?? undefined}
                              >
                                Desconectado de WhatsApp
                              </Badge>
                            )}
                            {!n.isActive && (
                              <Badge variant="light" color="gray" size="sm" radius="sm">
                                Inactivo
                              </Badge>
                            )}
                            {n.budgetExceededAt && (
                              <Badge
                                variant="light"
                                color="red"
                                size="sm"
                                radius="sm"
                                title="Se alcanzó el límite de IA del mes: el asistente sigue atendiendo con los menús."
                              >
                                IA en pausa
                              </Badge>
                            )}
                            <Badge
                              variant="light"
                              color="gray"
                              size="sm"
                              radius="sm"
                              tt="none"
                              title="Los códigos por los que responde el bot de este número. En el panel se ve todo igual."
                            >
                              Bot: {botCodesLabel(botCodeIds(n), orgCodes)}
                            </Badge>
                            {n.assistant?.customized && (
                              <Badge
                                variant="light"
                                color="violet"
                                size="sm"
                                radius="sm"
                                tt="none"
                                leftSection={<Bot className="size-3" />}
                                title="Este número tiene su propio asistente"
                              >
                                {n.assistant.botName ?? 'Asistente propio'}
                              </Badge>
                            )}
                            {n.usage.planPaused && (
                              <Badge
                                variant="light"
                                color="yellow"
                                size="sm"
                                radius="sm"
                                leftSection={<PowerOff className="size-3" />}
                                title="Llegó al límite de su plan este mes: se elige en Inicio o en Facturación si sigue en el plan siguiente"
                              >
                                En pausa por el plan
                              </Badge>
                            )}
                            {n.botEnabled === false && (
                              <Badge
                                variant="light"
                                color="red"
                                size="sm"
                                radius="sm"
                                leftSection={<PowerOff className="size-3" />}
                                title="El bot está apagado en este número: la oficina responde sus chats"
                              >
                                Bot apagado
                              </Badge>
                            )}
                          </div>
                        </div>
                      </Table.Td>
                      <Table.Td className="fold:col-span-2">
                        {n.responsibleCode ? (
                          <Text size="sm" c="dimmed">
                            <span className="font-mono tabular-nums">{n.responsibleCode.code}</span>
                            {n.responsibleCode.holderName ? ` · ${n.responsibleCode.holderName}` : ''}
                          </Text>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </Table.Td>
                      <Table.Td>
                        <span className="font-mono font-medium tabular-nums">{int(n.usage.messages)}</span>
                        <span className="hidden fold:inline"> {n.usage.messages === 1 ? 'token' : 'tokens'}</span>
                        <Text size="xs" c="dimmed">
                          {n.usage.plan ? `plan ${n.usage.plan.trial ? 'Prueba' : n.usage.plan.name}` : 'tokens usados'}
                          {n.usage.upgraded && ' · subió de plan'}
                        </Text>
                      </Table.Td>
                      {canManageOrg && (
                        <Table.Td className="fold:self-start fold:text-right">
                          <span>
                            <span className="font-mono tabular-nums">{int(n.usage.openaiCalls ?? 0)}</span> consultas a
                            la IA
                          </span>
                          <Text size="xs" c="dimmed" className="fold:hidden">
                            respuestas que no resolvieron los menús
                          </Text>
                        </Table.Td>
                      )}
                      <Table.Td pr="md" className="fold:col-span-2">
                        <Group justify="flex-end" gap={4} wrap="nowrap">
                          <Button
                            variant="subtle"
                            color="gray"
                            size="xs"
                            leftSection={<Bot className="size-3.5" />}
                            title={
                              n.canConfigureAssistant
                                ? 'Nombre, personas, horario y datos propios de este número'
                                : 'Ver el asistente de este número'
                            }
                            data-help="numero-asistente"
                            onClick={() => {
                              setAssistantId(n.id)
                              setAssistantOpen(true)
                            }}
                          >
                            Asistente
                          </Button>
                          {canManageOrg && (
                            <>
                              <Button
                                variant="subtle"
                                color="gray"
                                size="xs"
                                onClick={() => {
                                  setEditing(n)
                                  setDialogOpen(true)
                                }}
                              >
                                Editar
                              </Button>
                              <ActionIcon
                                variant="subtle"
                                color="gray"
                                aria-label={`Dar de baja ${numberLabel(n)}`}
                                title="Dar de baja"
                                onClick={() => setDeleteTarget(n)}
                              >
                                <Trash2 className="size-4" />
                              </ActionIcon>
                            </>
                          )}
                        </Group>
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          </Paper>
        </Crossfade>
      </RequirePrincipal>

      <Modal
        opened={dialogOpen}
        onClose={() => setDialogOpen(false)}
        centered
        size={480}
        title={<Text fw={600}>{editing ? 'Editar número' : 'Registrar número'}</Text>}
      >
        <Text size="sm" c="dimmed" mb="md">
          {editing
            ? 'Actualizá el número visible, el código responsable o los códigos por los que responde el bot.'
            : 'Registrá un número de Meta para que el bot lo atienda.'}
        </Text>
        {dialogOpen && <NumberForm key={editing?.id ?? 'new'} existing={editing} onDone={() => setDialogOpen(false)} />}
      </Modal>

      <NumberAssistantSheet
        numberId={assistantId}
        open={assistantOpen}
        onOpenChange={open => {
          setAssistantOpen(open)
          if (!open) clearLinkedNumber()
        }}
      />

      <Modal
        opened={!!deleteTarget}
        onClose={() => !remove.isPending && setDeleteTarget(null)}
        closeOnClickOutside={!remove.isPending}
        closeOnEscape={!remove.isPending}
        withCloseButton={false}
        centered
        title={<Text fw={600}>¿Dar de baja el número?</Text>}
      >
        <Text size="sm" c="dimmed">
          El bot dejará de atender{' '}
          <span className="font-medium text-ink">{shownDeleteTarget && numberLabel(shownDeleteTarget)}</span> y su
          consumo del mes deja de verse acá. Si Meta lo desconectó, no lo des de baja: usá Reconectar número.
        </Text>
        <Group justify="flex-end" gap="xs" mt="lg">
          <Button variant="default" onClick={() => setDeleteTarget(null)} disabled={remove.isPending}>
            Cancelar
          </Button>
          <Button
            color="red"
            disabled={remove.isPending}
            onClick={() => {
              if (!deleteTarget) return
              remove.mutate(deleteTarget.id, {
                onSuccess: () => {
                  toast.success('Número dado de baja')
                  setDeleteTarget(null)
                },
                onError: () => toast.error('No se pudo dar de baja.'),
              })
            }}
          >
            {remove.isPending ? 'Procesando…' : 'Dar de baja'}
          </Button>
        </Group>
      </Modal>
    </PageContainer>
  )
}
