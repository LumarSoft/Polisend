'use client'

import { useState, type FormEvent } from 'react'
import { Phone } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Fieldset, Group, Select, SimpleGrid, Stack, Text, Textarea, TextInput } from '@mantine/core'
import type { Task, TaskPerson } from '@/types/api/tasks'
import { useTaskActions } from '../hooks/use-task-actions'
import { dueDay, personName, today, tomorrow } from '../lib/tasks-format'
import { Modal } from './panel-modal'

interface Props {
  /** The task to edit; omitted to create one. */
  task?: Task
  people: TaskPerson[]
  /** Who a new task is for by default. */
  defaultAssigneeId?: number
  onClose: () => void
}

export function TaskFormDialog({ task, people, defaultAssigneeId, onClose }: Props) {
  const { create, update } = useTaskActions()
  const [assigneeId, setAssigneeId] = useState<number | ''>(task?.assignedTo.id ?? defaultAssigneeId ?? '')
  const [title, setTitle] = useState(task?.title ?? '')
  const [description, setDescription] = useState(task?.description ?? '')
  const [dueDate, setDueDate] = useState(task?.dueDate ? dueDay(task.dueDate) : '')
  const [contactName, setContactName] = useState(task?.contactName ?? '')
  const [contactPhone, setContactPhone] = useState(task?.contactPhone ?? '')
  const saving = create.isPending || update.isPending

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (assigneeId === '' || !title.trim()) return
    const data = {
      title,
      description,
      assignedToUserId: assigneeId,
      dueDate: dueDate || null,
      contactName,
      contactPhone,
    }
    const onError = () => toast.error('No se pudo guardar la tarea. Probá de nuevo.')
    if (task) {
      update.mutate(
        { id: task.id, data },
        {
          onSuccess: () => {
            toast.success('Tarea actualizada')
            onClose()
          },
          onError,
        },
      )
    } else {
      create.mutate(data, {
        onSuccess: created => {
          toast.success(`Tarea para ${personName(created.assignedTo)} creada`)
          onClose()
        },
        onError,
      })
    }
  }

  const quickDates = [
    { label: 'Hoy', value: today() },
    { label: 'Mañana', value: tomorrow() },
    { label: 'Sin fecha', value: '' },
  ]

  const peopleOptions = people.map(person => ({
    value: String(person.id),
    label: `${personName(person)}${person.name ? ` (${person.email})` : ''}`,
  }))

  return (
    <Modal.Root
      opened
      onClose={() => !saving && onClose()}
      closeOnClickOutside={!saving}
      closeOnEscape={!saving}
      centered
      size="lg"
    >
      <Modal.Overlay />
      <Modal.Content data-help="tarea-form">
        <Modal.Header>
          <Modal.Title fw={600}>{task ? 'Editar tarea' : 'Nueva tarea'}</Modal.Title>
          <Modal.CloseButton disabled={saving} />
        </Modal.Header>
        <Modal.Body>
          <form onSubmit={handleSubmit}>
            <Text size="sm" c="dimmed">
              Un llamado para devolver, algo para enviar o cualquier pendiente que no pasa por el bot.
            </Text>

            <Stack gap="md" py="md">
              <Select
                id="task-assignee"
                label="Para"
                required
                placeholder="Elegí a quién"
                data={peopleOptions}
                allowDeselect={false}
                value={assigneeId === '' ? null : String(assigneeId)}
                onChange={value => setAssigneeId(value ? Number(value) : '')}
              />

              <TextInput
                id="task-title"
                label="Qué hay que hacer"
                required
                data-autofocus
                maxLength={200}
                placeholder="Llamar a Pérez por la renovación del Gol"
                value={title}
                onChange={e => setTitle(e.target.value)}
              />

              <Textarea
                id="task-description"
                label={
                  <>
                    Detalle{' '}
                    <Text span inherit c="dimmed" fw={400}>
                      (opcional)
                    </Text>
                  </>
                }
                rows={3}
                resize="vertical"
                maxLength={5000}
                placeholder="Llamó a las 10, quiere pasar a todo riesgo."
                value={description}
                onChange={e => setDescription(e.target.value)}
              />

              <div>
                <Text component="label" htmlFor="task-due" size="sm" fw={500} display="block" mb={6}>
                  Para cuándo
                </Text>
                <Group gap="xs">
                  {quickDates.map(option => (
                    <Button
                      key={option.label}
                      type="button"
                      size="compact-sm"
                      variant={dueDate === option.value ? 'light' : 'default'}
                      aria-pressed={dueDate === option.value}
                      fw={500}
                      onClick={() => setDueDate(option.value)}
                    >
                      {option.label}
                    </Button>
                  ))}
                  <TextInput
                    id="task-due"
                    type="date"
                    size="xs"
                    value={dueDate}
                    onChange={e => setDueDate(e.target.value)}
                    classNames={{ input: 'font-mono tabular-nums' }}
                  />
                </Group>
              </div>

              <Fieldset
                radius="md"
                p="sm"
                legend={
                  <Group gap={6} wrap="nowrap" component="span">
                    <Phone className="size-3.5" />
                    <Text span size="sm" fw={500}>
                      Si viene de un llamado{' '}
                      <Text span inherit c="dimmed" fw={400}>
                        (opcional)
                      </Text>
                    </Text>
                  </Group>
                }
              >
                <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="xs">
                  <TextInput
                    aria-label="Nombre de quien llamó"
                    maxLength={120}
                    placeholder="Quién llamó"
                    value={contactName}
                    onChange={e => setContactName(e.target.value)}
                  />
                  <TextInput
                    aria-label="Teléfono para devolver el llamado"
                    type="tel"
                    maxLength={40}
                    placeholder="Teléfono"
                    value={contactPhone}
                    onChange={e => setContactPhone(e.target.value)}
                    classNames={{ input: 'font-mono tabular-nums' }}
                  />
                </SimpleGrid>
              </Fieldset>
            </Stack>

            <Group justify="flex-end" gap="xs">
              <Button type="button" variant="default" onClick={onClose} disabled={saving}>
                Cancelar
              </Button>
              <Button
                data-help="tarea-crear"
                type="submit"
                loading={saving}
                disabled={assigneeId === '' || !title.trim()}
              >
                {task ? 'Guardar cambios' : 'Crear tarea'}
              </Button>
            </Group>
          </form>
        </Modal.Body>
      </Modal.Content>
    </Modal.Root>
  )
}
