'use client'

import { useRef, useState } from 'react'
import { MessageSquareText, RefreshCw, RotateCcw, Save } from 'lucide-react'
import { toast } from 'sonner'
import { Badge, Button, Group, Paper, Select, Stack, Text, TextInput, Textarea } from '@mantine/core'
import { ApiError } from '@/lib/api-client'
import type {
  NoticeText,
  NoticeTextAccount,
  NoticeTextKind,
  NoticeTextScope,
  NoticeTextSending,
  NoticeTextStatus,
} from '@/types/api/notice-texts'
import { useLastPresent } from '../hooks/use-last-present'
import { useNoticeText, useNoticeTextActions } from '../hooks/use-notice-text'
import { renderMessage } from '../lib/campaigns-format'
import { InboxMessageText } from './inbox-message-text'
import { PanelState, type PanelColor } from './panel-ui'
import { Modal } from './panel-modal'

/** Meta's limit for a text header. */
const MAX_TITLE = 60

const TITLES: Record<NoticeTextKind, string> = {
  payment_rejection: 'Texto del aviso de rechazo',
  policy_expiry: 'Texto del aviso de póliza vencida',
}

const STATUS_LABELS: Record<NoticeTextStatus, string> = {
  APPROVED: 'Aprobado por Meta',
  PENDING: 'En revisión de Meta',
  REJECTED: 'Rechazado por Meta',
  ERROR: 'No se pudo mandar a Meta',
  NOT_SUBMITTED: 'Se manda a Meta en menos de una hora',
  UNKNOWN: 'Meta no respondió',
}

const STATUS_COLORS: Record<NoticeTextStatus, PanelColor> = {
  APPROVED: 'green',
  PENDING: 'yellow',
  REJECTED: 'red',
  ERROR: 'red',
  NOT_SUBMITTED: 'gray',
  UNKNOWN: 'gray',
}

/** What the account's numbers send while the current text is not approved there. */
const SENDING_LABELS: Record<Exclude<NoticeTextSending, 'own' | null>, string> = {
  previous: 'Mientras tanto, los avisos salen con tu texto anterior.',
  general: 'Mientras tanto, este número manda el texto general.',
  platform: 'Mientras tanto, los avisos salen con el texto de la plataforma.',
  none: 'Esta cuenta todavía no tiene ningún texto aprobado: los avisos salen por otro número.',
}

const failed = (error: unknown, fallback: string) =>
  toast.error(error instanceof ApiError && error.status < 500 ? error.message : fallback)

const formatDay = (iso: string) =>
  new Date(iso).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })

/** "Texto del aviso": opens the organization's text of a notice, to read or (the SuperAdmin) change. */
export function NoticeTextButton({ kind }: { kind: NoticeTextKind }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="default"
        onClick={() => setOpen(true)}
        leftSection={<MessageSquareText className="size-4" />}
      >
        Texto del aviso
      </Button>
      <NoticeTextDialog kind={kind} open={open} onOpenChange={setOpen} />
    </>
  )
}

function NoticeTextDialog({
  kind,
  open,
  onOpenChange,
}: {
  kind: NoticeTextKind
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  // Undefined until the user picks: the API opens the general text for the SuperAdmin, an admin's own number for them.
  const [scope, setScope] = useState<NoticeTextScope>(undefined)
  const { data, isError } = useNoticeText(kind, scope, open)

  return (
    <Modal.Stack>
      <Modal
        stackId="notice-text"
        opened={open}
        onClose={() => onOpenChange(false)}
        centered
        size={896}
        title={<Text fw={600}>{TITLES[kind]}</Text>}
      >
        <Text size="sm" c="dimmed" mb="md">
          Es el mensaje que reciben los clientes por WhatsApp. Cada número puede tener el suyo; si no, manda el general
          de la organización.
        </Text>
        {isError ? (
          <PanelState kind="error" title="No se pudo cargar el texto del aviso." bare />
        ) : !data ? (
          <PanelState kind="loading" />
        ) : (
          <Stack gap="md">
            {data.scopes.length > 1 && (
              <Group gap="xs">
                <Text component="label" htmlFor={`notice-scope-${kind}`} fz={13} fw={500}>
                  Texto de
                </Text>
                <Select
                  id={`notice-scope-${kind}`}
                  size="sm"
                  allowDeselect={false}
                  value={String(data.numberId ?? 'general')}
                  onChange={value => value && setScope(value === 'general' ? null : Number(value))}
                  data={data.scopes.map(option => ({
                    value: String(option.numberId ?? 'general'),
                    label: `${option.label}${option.numberId !== null && !option.hasOwn ? ' (sin texto propio)' : ''}`,
                  }))}
                  comboboxProps={{ withinPortal: true }}
                  className="min-w-[260px]"
                />
              </Group>
            )}
            {/* Another scope, a new saved text or dropping one starts the draft again from what it sends. */}
            <NoticeTextEditor
              key={`${data.numberId ?? 'general'}-${data.custom?.version ?? 0}`}
              kind={kind}
              scope={scope}
              view={data}
            />
          </Stack>
        )}
      </Modal>
    </Modal.Stack>
  )
}

/** The message as WhatsApp shows it: the title in bold, on the chat background. */
function MessagePreview({ text }: { text: string }) {
  return (
    <div className="wa wa-wallpaper rounded-xl p-4">
      <div className="ml-auto max-w-[92%] rounded-lg rounded-tr-none bg-(--wa-bubble-out) px-3 py-2 text-[13.5px] leading-relaxed text-(--wa-text) shadow-sm">
        <InboxMessageText text={text} />
      </div>
    </div>
  )
}

function NoticeTextEditor({
  kind,
  scope,
  view,
}: {
  kind: NoticeTextKind
  /** The scope the dialog asked for (its cache key). */
  scope: NoticeTextScope
  view: NoticeText
}) {
  const { save, reset, refresh } = useNoticeTextActions(kind, scope)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const canEdit = view.editable
  const ofNumber = view.numberId !== null
  // Without a text of its own, the editor starts from what the scope sends: the general text, or the platform's.
  const savedTitle = view.custom?.title ?? view.fallback.title ?? ''
  const savedBody = view.custom?.body ?? view.fallback.body
  const [title, setTitle] = useState(savedTitle)
  const [body, setBody] = useState(savedBody)
  const [confirm, setConfirm] = useState<'save' | 'reset' | null>(null)
  const shownConfirm = useLastPresent(confirm)

  const dirty = title.trim() !== savedTitle || body.trim() !== savedBody
  const error = !body.trim()
    ? 'Escribí el mensaje.'
    : title.trim().length > MAX_TITLE
      ? `El título puede tener hasta ${MAX_TITLE} caracteres.`
      : null
  const examples = Object.fromEntries(view.placeholders.map(p => [p.key, p.example]))
  const preview = (title.trim() ? `*${title.trim()}*\n\n` : '') + renderMessage(body.trim(), examples)

  /** Writes `{key}` where the cursor is (or at the end) and leaves the cursor after it. */
  const insertPlaceholder = (key: string) => {
    const token = `{${key}}`
    const el = textareaRef.current
    const start = el?.selectionStart ?? body.length
    const end = el?.selectionEnd ?? body.length
    setBody(body.slice(0, start) + token + body.slice(end))
    requestAnimationFrame(() => {
      if (!el) return
      el.focus()
      el.setSelectionRange(start + token.length, start + token.length)
    })
  }

  const doSave = () => {
    setConfirm(null)
    save.mutate(
      { title: title.trim(), body: body.trim(), phoneNumberId: view.numberId },
      {
        onSuccess: result =>
          toast.success(
            result.custom
              ? 'Texto guardado y enviado a revisión de Meta'
              : 'Es el texto que ya se manda: no cambió nada',
          ),
        onError: e => failed(e, 'No se pudo guardar el texto'),
      },
    )
  }
  const doReset = () => {
    setConfirm(null)
    reset.mutate(view.numberId, {
      onSuccess: () =>
        toast.success(
          ofNumber
            ? 'El número vuelve a mandar el texto general'
            : 'Los avisos vuelven a salir con el texto de la plataforma',
        ),
      onError: e => failed(e, 'No se pudo deshacer el texto'),
    })
  }
  const askMeta = () =>
    refresh.mutate(undefined, {
      onSuccess: () => toast.success('Estado actualizado con Meta'),
      onError: e => failed(e, 'No se pudo consultar a Meta'),
    })

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
      <Stack gap="md">
        <Text fz={12} c="dimmed">
          {view.custom
            ? `${ofNumber ? 'Texto propio de este número' : 'Texto general de la organización'}, guardado el ${formatDay(
                view.custom.createdAt,
              )}${view.custom.createdBy ? ` por ${view.custom.createdBy.name ?? view.custom.createdBy.email}` : ''}.`
            : view.fallback.source === 'general'
              ? 'Este número no tiene texto propio: manda el general de la organización.'
              : 'Hoy se manda el texto de la plataforma.'}
        </Text>

        {canEdit ? (
          <>
            <TextInput
              id={`notice-title-${kind}`}
              label="Título (opcional)"
              size="sm"
              value={title}
              maxLength={MAX_TITLE + 20}
              onChange={e => setTitle(e.target.value)}
              placeholder={kind === 'payment_rejection' ? 'Aviso de pago rechazado' : 'Tu póliza venció'}
              inputWrapperOrder={['label', 'input', 'description', 'error']}
              description={
                <>
                  Sale en negrita arriba del mensaje, igual para todos los clientes. Hasta {MAX_TITLE} caracteres, sin
                  emojis.{' '}
                  {title.trim().length > 0 && (
                    <span className="font-mono tabular-nums">{`(${title.trim().length}/${MAX_TITLE})`}</span>
                  )}
                </>
              }
            />

            <div className="flex flex-col gap-2">
              <Textarea
                id={`notice-body-${kind}`}
                ref={textareaRef}
                label="Mensaje"
                size="sm"
                value={body}
                onChange={e => setBody(e.target.value)}
                rows={7}
                classNames={{ input: 'leading-relaxed' }}
              />
              <Group gap={6}>
                <Text fz={11} c="dimmed">
                  Insertar dato:
                </Text>
                {view.placeholders.map(placeholder => (
                  <Button
                    key={placeholder.key}
                    type="button"
                    size="compact-xs"
                    variant="default"
                    radius="xl"
                    fw={400}
                    onClick={() => insertPlaceholder(placeholder.key)}
                    title={`Ejemplo: ${placeholder.example}`}
                  >
                    {placeholder.label}
                  </Button>
                ))}
              </Group>
              <Text fz={12} c="dimmed">
                Cada dato entre llaves se completa con el del cliente. El mensaje no puede empezar ni terminar con un
                dato. Es un aviso de servicio: si suena a venta u oferta, Meta lo rechaza o lo pasa a marketing (más
                caro, y no les llega a quienes desactivaron las promociones).
              </Text>
            </div>

            <Group gap="sm">
              <Button
                type="button"
                size="sm"
                onClick={() => setConfirm('save')}
                disabled={!dirty || !!error}
                loading={save.isPending}
                leftSection={<Save className="size-4" />}
              >
                Guardar y mandar a Meta
              </Button>
              {view.custom && (
                <Button
                  type="button"
                  size="sm"
                  variant="default"
                  onClick={() => setConfirm('reset')}
                  loading={reset.isPending}
                  leftSection={<RotateCcw className="size-4" />}
                >
                  {ofNumber ? 'Volver al texto general' : 'Volver al texto original'}
                </Button>
              )}
              {error && dirty && (
                <Text fz={12} c="red">
                  {error}
                </Text>
              )}
            </Group>
          </>
        ) : (
          <Paper withBorder radius="md" px="sm" py="xs" className="bg-secondary/40">
            <Text fz={12} c="dimmed">
              {ofNumber
                ? 'Solo el Admin de este número o el SuperAdmin pueden cambiar este texto.'
                : 'El texto general lo cambia el SuperAdmin. Vos podés cambiar el de tu número: elegilo arriba.'}
            </Text>
          </Paper>
        )}
      </Stack>

      <Stack gap="md">
        <Stack gap="xs">
          <SectionLabel>Así lo ve el cliente</SectionLabel>
          <MessagePreview text={preview} />
        </Stack>
        {view.custom && (
          <Stack gap="xs">
            <Group justify="space-between" gap="xs">
              <SectionLabel>Revisión de Meta</SectionLabel>
              <Button
                type="button"
                size="xs"
                variant="default"
                onClick={askMeta}
                disabled={view.accounts.length === 0}
                loading={refresh.isPending}
                leftSection={<RefreshCw className="size-3.5" />}
              >
                Consultar a Meta
              </Button>
            </Group>
            <AccountReviewList accounts={view.accounts} />
          </Stack>
        )}
      </Stack>

      <Modal
        stackId="notice-confirm"
        opened={confirm !== null}
        onClose={() => setConfirm(null)}
        centered
        size="md"
        title={
          <Text fw={600}>
            {shownConfirm === 'reset'
              ? ofNumber
                ? 'Volver al texto general'
                : 'Volver al texto de la plataforma'
              : 'Mandar el texto nuevo a Meta'}
          </Text>
        }
      >
        <Text size="sm" c="dimmed">
          {shownConfirm === 'reset'
            ? ofNumber
              ? 'Desde ahora este número manda el texto general de la organización y el suyo deja de usarse.'
              : 'Desde ahora los avisos salen con el texto de la plataforma (salvo los números con texto propio) y el general deja de usarse.'
            : 'Meta revisa el texto en la cuenta de cada número (de minutos a un día). Mientras tanto, los avisos siguen saliendo con el texto anterior.'}
        </Text>
        <Group justify="flex-end" gap="xs" mt="lg">
          <Button type="button" variant="default" onClick={() => setConfirm(null)}>
            Cancelar
          </Button>
          <Button type="button" onClick={shownConfirm === 'reset' ? doReset : doSave}>
            {shownConfirm === 'reset'
              ? ofNumber
                ? 'Volver al general'
                : 'Volver al original'
              : 'Guardar y mandar a Meta'}
          </Button>
        </Group>
      </Modal>
    </div>
  )
}

/** A small uppercase heading over a block of the dialog. */
function SectionLabel({ children }: { children: string }) {
  return (
    <Text fz={11} tt="uppercase" lts="0.08em" c="dimmed" fw={500}>
      {children}
    </Text>
  )
}

/** Where Meta's review stands in each WhatsApp account, and what its numbers send meanwhile. */
function AccountReviewList({ accounts }: { accounts: NoticeTextAccount[] }) {
  if (!accounts.length) {
    return (
      <Text fz={12} c="dimmed">
        La organización todavía no tiene un número de WhatsApp conectado para mandar el texto a Meta.
      </Text>
    )
  }
  return (
    <ul className="flex flex-col gap-2">
      {accounts.map(account => (
        <Paper component="li" key={account.id} withBorder radius="md" px="sm" py="xs">
          <Group justify="space-between" gap="xs">
            <div className="min-w-0">
              <Text fz={13} fw={500} truncate>
                {account.wabaName ?? 'Cuenta de WhatsApp'}
              </Text>
              <Text fz={11} c="dimmed" className="font-mono tabular-nums">
                {account.numbers.join(', ') || 'Sin números'}
              </Text>
            </div>
            <Badge variant="light" size="sm" radius="sm" tt="none" color={STATUS_COLORS[account.status]}>
              {STATUS_LABELS[account.status]}
            </Badge>
          </Group>
          {account.reason && (
            <Text fz={12} c="red" mt={6}>
              {account.reason}
            </Text>
          )}
          {account.marketing && (
            <Text fz={12} mt={6} className="text-amber-700 dark:text-amber-400">
              Meta lo clasificó como marketing: cada aviso cuesta más y no les llega a quienes desactivaron las
              promociones. Sacale lo que suene a venta y volvé a guardarlo.
            </Text>
          )}
          {account.sending && account.sending !== 'own' && (
            <Text fz={12} c="dimmed" mt={6}>
              {SENDING_LABELS[account.sending]}
            </Text>
          )}
        </Paper>
      ))}
    </ul>
  )
}
