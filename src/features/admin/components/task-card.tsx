'use client'

import { useState } from 'react'
import { CalendarDays, Check, MessageSquare, MoreVertical, Pencil, Phone, SendHorizontal, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ActionIcon, Anchor, Badge, Group, Menu, Paper, Select, Text, TextInput, UnstyledButton } from '@mantine/core'
import { cn } from '@/lib/utils'
import { TASK_STATUS_LABEL, type Task, type TaskStatus } from '@/types/api/tasks'
import { useTaskActions } from '../hooks/use-task-actions'
import { dueLabel, personName, shortDateTime } from '../lib/tasks-format'

interface Props {
  task: Task
  /** Shown as new: unseen by its assignee when the list was opened. */
  isNew: boolean
  /** In the lists of tasks I assigned: its person hasn't looked at it yet. */
  unseenByAssignee: boolean
  canDelete: boolean
  onEdit: () => void
  onDelete: () => void
}

/** Mantine color of each status, shown as a dot in the status select. */
const STATUS_COLOR: Record<TaskStatus, 'gray' | 'yellow' | 'green'> = {
  PENDING: 'gray',
  IN_PROGRESS: 'yellow',
  DONE: 'green',
}

const STATUS_OPTIONS = (Object.keys(TASK_STATUS_LABEL) as TaskStatus[]).map(status => ({
  value: status,
  label: TASK_STATUS_LABEL[status],
}))

export function TaskCard({ task, isNew, unseenByAssignee, canDelete, onEdit, onDelete }: Props) {
  const { update, comment } = useTaskActions()
  const [showComments, setShowComments] = useState(isNew && task.comments.length > 0)
  const [reply, setReply] = useState('')
  const done = task.status === 'DONE'
  // "Novedad" when the latest reply is someone else's, "Nueva" for a task not yet seen.
  const lastComment = task.comments.at(-1)
  const replyFromOthers = lastComment !== undefined && lastComment.user.id !== task.assignedTo.id
  const due = task.dueDate && !done ? dueLabel(task.dueDate) : null

  function setStatus(status: TaskStatus) {
    update.mutate(
      { id: task.id, data: { status } },
      {
        onSuccess: () => {
          if (status === 'DONE') toast.success('Tarea hecha')
        },
        onError: () => toast.error('No se pudo cambiar el estado'),
      },
    )
  }

  function sendReply() {
    const body = reply.trim()
    if (!body || comment.isPending) return
    comment.mutate(
      { id: task.id, body },
      {
        onSuccess: () => setReply(''),
        onError: () => toast.error('No se pudo enviar la respuesta'),
      },
    )
  }

  return (
    <li className={cn('flex gap-3 px-4 py-3', isNew && 'bg-ember-soft/30')}>
      <ActionIcon
        onClick={() => setStatus(done ? 'PENDING' : 'DONE')}
        disabled={update.isPending}
        aria-label={done ? 'Marcar como pendiente' : 'Marcar como hecha'}
        title={done ? 'Marcar como pendiente' : 'Marcar como hecha'}
        variant={done ? 'filled' : 'default'}
        color="green"
        radius="xl"
        size={22}
        mt={2}
        className={cn(
          'shrink-0',
          !done && 'text-transparent hover:border-(--mantine-color-green-6) hover:text-(--mantine-color-green-6)',
        )}
      >
        <Check className="size-3.5" strokeWidth={3} />
      </ActionIcon>

      <div className="min-w-0 flex-1">
        <Group justify="space-between" align="flex-start" gap="xs">
          <div className="min-w-0">
            <Text fz={14} fw={600} c={done ? 'dimmed' : undefined} td={done ? 'line-through' : undefined}>
              {isNew && (
                <Badge variant="filled" size="xs" radius="sm" mr={8} className="align-middle">
                  {replyFromOthers ? 'Novedad' : 'Nueva'}
                </Badge>
              )}
              {task.title}
            </Text>
            <Text size="xs" c="dimmed" mt={2}>
              Para{' '}
              <Text span inherit fw={500} className="text-ink-3">
                {personName(task.assignedTo)}
              </Text>{' '}
              · de {personName(task.createdBy)} ·{' '}
              <span className="font-mono tabular-nums">{shortDateTime(task.createdAt)}</span>
              {done && task.completedAt && (
                <>
                  {' '}
                  · hecha <span className="font-mono tabular-nums">{shortDateTime(task.completedAt)}</span>
                </>
              )}
              {unseenByAssignee && !done && (
                <Text span inherit c="yellow">
                  {' '}
                  · todavía no la vio
                </Text>
              )}
            </Text>
          </div>

          <Group gap={6} wrap="nowrap" className="shrink-0">
            <Select
              aria-label={`Estado de ${task.title}`}
              size="xs"
              w={128}
              data={STATUS_OPTIONS}
              allowDeselect={false}
              value={task.status}
              disabled={update.isPending}
              onChange={value => value && setStatus(value as TaskStatus)}
              leftSection={
                <span
                  className="size-2 rounded-full"
                  style={{ background: `var(--mantine-color-${STATUS_COLOR[task.status]}-filled)` }}
                />
              }
            />
            <Menu position="bottom-end" width={170}>
              <Menu.Target>
                <ActionIcon variant="subtle" color="gray" aria-label={`Opciones de ${task.title}`}>
                  <MoreVertical className="size-4" />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Item leftSection={<Pencil className="size-4" />} onClick={onEdit}>
                  Editar
                </Menu.Item>
                {canDelete && (
                  <Menu.Item color="red" leftSection={<Trash2 className="size-4" />} onClick={onDelete}>
                    Eliminar
                  </Menu.Item>
                )}
              </Menu.Dropdown>
            </Menu>
          </Group>
        </Group>

        {task.description && (
          <Text size="sm" mt={8} maw={768} className="break-words whitespace-pre-wrap text-ink-3">
            {task.description}
          </Text>
        )}

        <Group gap="md" mt={10} className="gap-y-1.5 text-[12.5px]">
          {due && (
            <Text
              span
              size="xs"
              fw={500}
              c={due.overdue ? 'red' : due.soon ? 'yellow' : 'dimmed'}
              className="inline-flex items-center gap-1"
            >
              <CalendarDays className="size-3.5" />
              {due.overdue ? `Vencida: ${due.text}` : due.text}
            </Text>
          )}
          {(task.contactName || task.contactPhone) && (
            <Text span size="xs" c="dimmed" className="inline-flex items-center gap-1">
              <Phone className="size-3.5" />
              {task.contactName}
              {task.contactName && task.contactPhone && ' · '}
              {task.contactPhone && (
                <Anchor
                  href={`tel:${task.contactPhone.replace(/[^\d+]/g, '')}`}
                  size="xs"
                  className="font-mono tabular-nums"
                >
                  {task.contactPhone}
                </Anchor>
              )}
            </Text>
          )}
          <UnstyledButton
            onClick={() => setShowComments(open => !open)}
            className="inline-flex items-center gap-1 text-[12px] text-muted-foreground hover:text-ember-2"
          >
            <MessageSquare className="size-3.5" />
            {task.comments.length === 0
              ? 'Responder'
              : task.comments.length === 1
                ? '1 respuesta'
                : `${task.comments.length} respuestas`}
          </UnstyledButton>
        </Group>

        {showComments && (
          <Paper withBorder radius="md" p="sm" mt="sm" maw={768} className="bg-secondary/30">
            {task.comments.length > 0 && (
              <ul className="mb-3 flex flex-col gap-2.5">
                {task.comments.map(item => (
                  <li key={item.id} className="text-[13px]">
                    <Text span size="sm" fw={500}>
                      {personName(item.user)}
                    </Text>{' '}
                    <Text span size="xs" c="dimmed" className="font-mono tabular-nums">
                      {shortDateTime(item.createdAt)}
                    </Text>
                    <Text size="sm" className="break-words whitespace-pre-wrap text-ink-3">
                      {item.body}
                    </Text>
                  </li>
                ))}
              </ul>
            )}
            <Group gap="xs" wrap="nowrap">
              <TextInput
                value={reply}
                onChange={e => setReply(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    sendReply()
                  }
                }}
                maxLength={2000}
                placeholder="Escribí una respuesta: «Ya lo llamé», «Me falta el DNI»…"
                className="min-w-0 flex-1"
              />
              <ActionIcon
                size={36}
                onClick={sendReply}
                disabled={!reply.trim() || comment.isPending}
                loading={comment.isPending}
                aria-label="Enviar respuesta"
              >
                <SendHorizontal className="size-4" />
              </ActionIcon>
            </Group>
          </Paper>
        )}
      </div>
    </li>
  )
}
