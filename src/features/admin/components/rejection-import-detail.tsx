'use client'

import { useState } from 'react'
import Link from 'next/link'
import { CheckCheck, Eye, MessageSquare, MessageSquareReply, Send, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ActionIcon, Badge, Button, Checkbox, Group, Loader, Modal, Table, Text } from '@mantine/core'
import { ApiError } from '@/lib/api-client'
import { cn } from '@/lib/utils'
import type { Rejection } from '@/types/api/rejections'
import { usePlanFeature } from '../hooks/use-billing'
import { useLastPresent } from '../hooks/use-last-present'
import { useRejectionActions, useRejectionImport } from '../hooks/use-rejections'
import { useRejectionSelection } from '../hooks/use-rejection-selection'
import { useWhileOpen } from '../hooks/use-while-open'
import {
  deliveryNote,
  formatDay,
  formatMoment,
  formatMoney,
  formatWaId,
  isOpen,
  isUnanswered,
  paymentMeans,
  statusLabel,
  summarize,
} from '../lib/rejections-format'
import { personName } from '../lib/tasks-format'
import { Crossfade } from './crossfade'
import { InboxMessageText } from './inbox-message-text'

type Confirm = 'send' | 'mark' | 'delete' | null

/** Which rows the table shows: all, or the sent notices by whether the client answered. */
type ReplyFilter = 'all' | 'replied' | 'unanswered'

const errorText = (error: unknown, fallback: string) => (error instanceof ApiError ? error.message : fallback)

export function RejectionImportDetail({ importId, onDeleted }: { importId: number; onDeleted: () => void }) {
  const { data, isLoading, isError } = useRejectionImport(importId)
  const selection = useRejectionSelection(importId, data?.rows)
  const { send, mark, remove } = useRejectionActions()
  const notices = usePlanFeature('rejection_notices')
  const [confirm, setConfirm] = useState<Confirm>(null)
  const [preview, setPreview] = useState<Rejection | null>(null)
  const [replyFilter, setReplyFilter] = useState<ReplyFilter>('all')
  const busy = send.isPending || mark.isPending || remove.isPending
  const shownPreview = useLastPresent(preview)
  // Sending or marking empties the selection, and that is also what closes the dialog that counts it.
  const confirming = confirm !== null
  const shownConfirm = useWhileOpen(confirm, confirming)
  const sendCount = useWhileOpen(selection.toSend.length, confirming)
  const markCount = useWhileOpen(selection.toMark.length, confirming)
  const example = useWhileOpen(selection.toSend[0]?.message, confirming)

  if (isError) {
    return (
      <Text role="alert" c="red" ta="center" p="xl">
        No se pudo cargar el Excel.
      </Text>
    )
  }
  if (isLoading || !data) {
    return (
      <Group justify="center" gap="xs" p="xl">
        <Loader size="xs" />
        <Text size="sm" c="dimmed">
          Cargando rechazos…
        </Text>
      </Group>
    )
  }

  const totals = summarize(data.rows)
  const rows = data.rows.filter(row =>
    replyFilter === 'replied' ? row.reply != null : replyFilter === 'unanswered' ? isUnanswered(row) : true,
  )
  const toggleReplyFilter = (filter: ReplyFilter) => setReplyFilter(current => (current === filter ? 'all' : filter))

  function runConfirmed() {
    if (confirm === 'send') {
      send.mutate(
        { id: importId, ids: selection.toSend.map(row => row.id) },
        {
          onSuccess: () => {
            toast.success('Enviando los avisos por WhatsApp…')
            setConfirm(null)
          },
          onError: error => toast.error(errorText(error, 'No se pudieron enviar los avisos')),
        },
      )
    } else if (confirm === 'mark') {
      mark.mutate(
        { id: importId, ids: selection.toMark.map(row => row.id) },
        {
          onSuccess: () => {
            toast.success('Marcados como avisados')
            setConfirm(null)
          },
          onError: error => toast.error(errorText(error, 'No se pudieron marcar')),
        },
      )
    } else if (confirm === 'delete') {
      remove.mutate(importId, {
        onSuccess: () => {
          toast.success('Carga eliminada')
          setConfirm(null)
          onDeleted()
        },
        onError: error => toast.error(errorText(error, 'No se pudo eliminar la carga')),
      })
    }
  }

  const sendBlocked = !notices.included
    ? notices.byRole
      ? 'Tu usuario no tiene habilitado el envío de avisos'
      : 'Tu plan no incluye el envío de avisos'
    : data.templateReady
      ? undefined
      : 'La plantilla de WhatsApp todavía no está habilitada'

  return (
    <div>
      <Group justify="space-between" align="flex-start" gap="sm" p="md" className="border-b border-line-2">
        <div className="min-w-0">
          <Text fz={15} fw={600} truncate component="h2">
            {data.fileName}
          </Text>
          <Text size="xs" c="dimmed" mt={2}>
            {data.periodLabel ? `${data.periodLabel} · ` : ''}Cargado por {personName(data.createdBy)} el{' '}
            {formatMoment(data.createdAt)}
          </Text>
        </div>
        <Button
          variant="subtle"
          color="gray"
          size="xs"
          onClick={() => setConfirm('delete')}
          disabled={busy || totals.sending > 0}
          leftSection={<Trash2 className="size-3.5" />}
        >
          Eliminar carga
        </Button>
      </Group>

      <Group gap={6} px="md" py="sm" className="border-b border-line-2">
        <Chip label="Para enviar" value={totals.ready} strong />
        <Chip label="Avisados" value={totals.sent} />
        {totals.undelivered > 0 && <Chip label="Sin entregar" value={totals.undelivered} />}
        {totals.sending > 0 && <Chip label="Enviando" value={totals.sending} />}
        {totals.failed > 0 && <Chip label="No se enviaron" value={totals.failed} />}
        <Chip label="Ya pagadas" value={totals.paid} />
        {totals.notified > 0 && <Chip label="Ya avisados antes" value={totals.notified} />}
        <Chip label="Sin WhatsApp" value={totals.noPhone} />
      </Group>

      {totals.replied + totals.unanswered > 0 && (
        <Group data-help="rechazos-respuestas" gap={6} px="md" py="sm" className="border-b border-line-2">
          <Text size="xs" c="dimmed" mr={4}>
            Seguimiento:
          </Text>
          <FilterChip
            label="Respondieron"
            value={totals.replied}
            active={replyFilter === 'replied'}
            onClick={() => toggleReplyFilter('replied')}
          />
          <FilterChip
            label="Sin respuesta"
            value={totals.unanswered}
            active={replyFilter === 'unanswered'}
            onClick={() => toggleReplyFilter('unanswered')}
          />
          {replyFilter !== 'all' && (
            <Button variant="subtle" color="gray" size="compact-xs" onClick={() => setReplyFilter('all')}>
              Ver todos
            </Button>
          )}
        </Group>
      )}

      <Group gap="xs" px="md" py="sm">
        <Button
          size="xs"
          onClick={() => setConfirm('send')}
          disabled={busy || !notices.included || !data.templateReady || selection.toSend.length === 0}
          title={sendBlocked}
          leftSection={<Send className="size-3.5" />}
          rightSection={<Count value={selection.toSend.length} />}
        >
          Enviar aviso{selection.toSend.length === 1 ? '' : 's'}
        </Button>
        <Button
          size="xs"
          variant="default"
          onClick={() => setConfirm('mark')}
          disabled={busy || selection.toMark.length === 0}
          leftSection={<CheckCheck className="size-3.5" />}
          rightSection={<Count value={selection.toMark.length} />}
        >
          Marcar como avisados a mano
        </Button>
        {totals.sending > 0 && (
          <Group gap={6}>
            <Loader size={12} />
            <Text size="xs" c="dimmed">
              Enviando de a uno…
            </Text>
          </Group>
        )}
        {!notices.included && (
          <Text size="xs" c="dimmed" w="100%">
            {notices.byRole
              ? 'Tu usuario no tiene habilitado el envío de avisos de rechazos. Lo define el soporte de la plataforma.'
              : `El plan de tus números no incluye el envío de avisos de rechazos${
                  notices.availableIn ? `: está desde el plan ${notices.availableIn}` : ''
                }. El plan de cada número se elige en Facturación.`}{' '}
            Mientras tanto podés avisar por otro medio y marcarlos como avisados a mano.
          </Text>
        )}
      </Group>

      <Crossfade swapKey={replyFilter}>
        <Table.ScrollContainer minWidth={920} className="table-fold">
          <Table fz={13} verticalSpacing={8} horizontalSpacing="xs" highlightOnHover className="border-t border-line-2">
            <Table.Thead className="bg-secondary/40">
              <Table.Tr className="text-[11px] tracking-wide whitespace-nowrap text-muted-foreground uppercase [&>th]:font-medium">
                <Table.Th w={44} pl="md">
                  <Checkbox
                    size="xs"
                    aria-label="Elegir todos"
                    disabled={replyFilter !== 'all'}
                    checked={selection.allSelected}
                    indeterminate={selection.someSelected}
                    onChange={selection.toggleAll}
                  />
                </Table.Th>
                <Table.Th>Asegurado</Table.Th>
                <Table.Th className="fold:hidden">Póliza · cuota</Table.Th>
                <Table.Th className="fold:hidden">Vencimiento</Table.Th>
                <Table.Th ta="right" className="fold:hidden">
                  Importe
                </Table.Th>
                <Table.Th className="fold:hidden">Medio · motivo</Table.Th>
                <Table.Th className="fold:hidden">WhatsApp</Table.Th>
                <Table.Th className="fold:hidden">Estado</Table.Th>
                <Table.Th className="fold:hidden">Respuesta</Table.Th>
                <Table.Th w={44} className="fold:hidden" />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows.length === 0 && (
                <Table.Tr>
                  <Table.Td colSpan={10} ta="center" py="xl" c="dimmed">
                    {replyFilter === 'replied' ? 'Nadie respondió todavía.' : 'Todos los avisados respondieron.'}
                  </Table.Td>
                </Table.Tr>
              )}
              {rows.map(row => {
                const status = statusLabel(row)
                const selected = isOpen(row) && selection.isSelected(row.id)
                return (
                  <Table.Tr
                    key={row.id}
                    bg={selected ? 'var(--mantine-primary-color-light)' : undefined}
                    className={cn(
                      'align-top fold:[--fold-columns:22px_minmax(0,1fr)_auto]',
                      !isOpen(row) && 'text-ink-3',
                    )}
                  >
                    <Table.Td pl="md" className="fold:row-span-4 fold:self-start">
                      {isOpen(row) && (
                        <Checkbox
                          size="xs"
                          mt={2}
                          aria-label={`Elegir ${row.holderName}`}
                          checked={selection.isSelected(row.id)}
                          onChange={() => selection.toggle(row.id)}
                        />
                      )}
                    </Table.Td>
                    <Table.Td>
                      <Text size="sm" fw={500} miw={160} c={isOpen(row) ? undefined : 'dimmed'}>
                        {row.holderName}
                      </Text>
                      <Text size="xs" c="dimmed">
                        {row.client ? 'En la cartera' : 'No está en la cartera'} · fila {row.rowNumber}
                      </Text>
                    </Table.Td>
                    <Table.Td className="font-mono whitespace-nowrap tabular-nums fold:order-1">
                      <FoldLabel>Póliza </FoldLabel>
                      {row.certificateNumber} · <FoldLabel>cuota </FoldLabel>
                      {row.installmentNumber}
                    </Table.Td>
                    <Table.Td className="font-mono whitespace-nowrap tabular-nums fold:order-1 fold:text-right">
                      <FoldLabel>Vence </FoldLabel>
                      {formatDay(row.dueDate)}
                    </Table.Td>
                    <Table.Td ta="right" className="font-mono whitespace-nowrap tabular-nums">
                      {formatMoney(row.amount)}
                    </Table.Td>
                    <Table.Td className="fold:order-2">
                      <Text size="sm">{paymentMeans(row)}</Text>
                      <Text size="xs" c="dimmed">
                        {row.reason}
                      </Text>
                    </Table.Td>
                    <Table.Td className="font-mono whitespace-nowrap tabular-nums fold:order-2 fold:text-right">
                      {row.waId ? formatWaId(row.waId) : <span className="text-muted-foreground">—</span>}
                    </Table.Td>
                    <Table.Td miw={190} className="fold:order-3">
                      <Badge variant="light" color={status.color} size="sm" radius="sm">
                        {status.text}
                      </Badge>
                      {row.error && (
                        <Text size="xs" c="red" mt={4} maw={220}>
                          {row.error}
                        </Text>
                      )}
                      {row.sentAt && (row.status === 'SENT' || row.status === 'MARKED') && (
                        <Text size="xs" c="dimmed" mt={4}>
                          {formatMoment(row.sentAt)}
                          {row.sentBy ? ` · ${personName(row.sentBy)}` : ''}
                          {deliveryNote(row) ? ` · ${deliveryNote(row)}` : ''}
                        </Text>
                      )}
                    </Table.Td>
                    <Table.Td className={row.reply ? 'fold:order-4 fold:col-span-2 fold:col-start-2' : 'fold:hidden'}>
                      <ReplyCell row={row} />
                    </Table.Td>
                    <Table.Td className="fold:order-3 fold:text-right">
                      {row.conversationId ? (
                        <ActionIcon
                          component={Link}
                          href={`/admin/inbox?conversation=${row.conversationId}`}
                          variant="subtle"
                          color="gray"
                          title="Ver el chat"
                          aria-label={`Ver el chat de ${row.holderName}`}
                        >
                          <MessageSquare className="size-4" />
                        </ActionIcon>
                      ) : (
                        <ActionIcon
                          variant="subtle"
                          color="gray"
                          onClick={() => setPreview(row)}
                          title="Ver el mensaje"
                          aria-label={`Ver el mensaje para ${row.holderName}`}
                        >
                          <Eye className="size-4" />
                        </ActionIcon>
                      )}
                    </Table.Td>
                  </Table.Tr>
                )
              })}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </Crossfade>

      <Modal
        opened={preview !== null}
        onClose={() => setPreview(null)}
        title={<Text fw={600}>Mensaje para {shownPreview?.holderName}</Text>}
        centered
      >
        <Text size="sm" c="dimmed" mb="sm">
          Lo que le llega por WhatsApp{shownPreview?.waId ? ` al ${formatWaId(shownPreview.waId)}` : ''}.
        </Text>
        <MessageBubble text={shownPreview?.message ?? ''} />
      </Modal>

      <Modal
        opened={confirm !== null}
        onClose={() => !busy && setConfirm(null)}
        closeOnClickOutside={!busy}
        closeOnEscape={!busy}
        withCloseButton={false}
        centered
        title={
          <Text fw={600}>
            {shownConfirm === 'send'
              ? `¿Enviar el aviso a ${sendCount} cliente${sendCount === 1 ? '' : 's'}?`
              : shownConfirm === 'mark'
                ? `¿Marcar ${markCount} como avisados a mano?`
                : '¿Eliminar esta carga?'}
          </Text>
        }
      >
        <Text size="sm" c="dimmed">
          {shownConfirm === 'send'
            ? 'El bot les escribe por WhatsApp de a uno. Si contestan, el bot sigue la charla sabiendo que es por este rechazo y el chat aparece en Whatsapp. Por ejemplo:'
            : shownConfirm === 'mark'
              ? 'No se les manda nada. Quedan como avisados y no se vuelven a ofrecer, tampoco si el mismo rechazo viene en otro Excel.'
              : 'Se borra la lista de este Excel. Los avisos que ya salieron siguen en los chats.'}
        </Text>
        {shownConfirm === 'send' && example && (
          <div className="mt-3">
            <MessageBubble text={example} />
          </div>
        )}
        <Group justify="flex-end" gap="xs" mt="lg">
          <Button variant="default" onClick={() => setConfirm(null)} disabled={busy}>
            Cancelar
          </Button>
          <Button color={shownConfirm === 'delete' ? 'red' : undefined} onClick={runConfirmed} loading={busy}>
            {shownConfirm === 'send' ? 'Sí, enviar' : shownConfirm === 'mark' ? 'Sí, marcar' : 'Sí, eliminar'}
          </Button>
        </Group>
      </Modal>
    </div>
  )
}

/** The count inside an action button, in the mono numbers of the panel. */
function Count({ value }: { value: number }) {
  return <span className="font-mono text-[11.5px] tabular-nums opacity-80">{value}</span>
}

function Chip({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <Badge
      variant={strong && value > 0 ? 'light' : 'default'}
      size="lg"
      radius="sm"
      tt="none"
      fw={500}
      rightSection={<span className="font-mono font-semibold tabular-nums">{value}</span>}
    >
      {label}
    </Badge>
  )
}

function FilterChip({
  label,
  value,
  active,
  onClick,
}: {
  label: string
  value: number
  active: boolean
  onClick: () => void
}) {
  return (
    <Button
      size="compact-sm"
      variant={active ? 'light' : 'default'}
      aria-pressed={active}
      onClick={onClick}
      fw={500}
      rightSection={<span className="font-mono font-semibold tabular-nums">{value}</span>}
    >
      {label}
    </Button>
  )
}

/** What the client answered to the notice, or that they have not yet. */
/** What the heading says of a figure, for when the table folds and there is no heading. */
function FoldLabel({ children }: { children: string }) {
  return <span className="hidden font-sans text-muted-foreground fold:inline">{children}</span>
}

function ReplyCell({ row }: { row: Rejection }) {
  if (row.reply) {
    return (
      <div className="max-w-[240px]">
        <p className="flex items-center gap-1 text-[11.5px] font-medium text-emerald-700 dark:text-emerald-400">
          <MessageSquareReply className="size-3.5 shrink-0" /> Respondió {formatMoment(row.reply.at)}
        </p>
        <p className="mt-0.5 line-clamp-2 text-[11.5px] text-ink-3" title={row.reply.text}>
          «{row.reply.text}»
        </p>
      </div>
    )
  }
  if (isUnanswered(row)) {
    return (
      <span className="text-[11.5px] font-medium whitespace-nowrap text-amber-700 dark:text-amber">Sin respuesta</span>
    )
  }
  return <span className="text-muted-foreground">—</span>
}

function MessageBubble({ text }: { text: string }) {
  return (
    <div className="rounded-lg bg-secondary/60 p-3">
      <p className="max-w-[420px] rounded-lg rounded-tl-none bg-card p-3 text-[13.5px] leading-relaxed text-ink shadow-sm">
        <InboxMessageText text={text} />
      </p>
    </div>
  )
}
