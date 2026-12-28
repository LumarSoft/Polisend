'use client'

import { useState } from 'react'
import { ListTodo, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Badge, Button, Group, Paper, SegmentedControl, Select, Text } from '@mantine/core'
import type { Task, TaskView } from '@/types/api/tasks'
import { useProfile } from '../hooks/use-profile'
import { useRole } from '../hooks/use-role'
import { useTaskActions } from '../hooks/use-task-actions'
import { useTaskPeople, useTasks, useTaskStats } from '../hooks/use-tasks'
import { useTaskVisit } from '../hooks/use-task-visit'
import { useTenantQueriesEnabled } from '../hooks/use-tenant-queries'
import { personName } from '../lib/tasks-format'
import { TaskCard } from './task-card'
import { TaskFormDialog } from './task-form-dialog'
import { NetworkFilter } from './network-filter'
import { RequirePrincipal } from './require-principal'
import { useAddressFilters, useUrlTab } from '../hooks/use-address'
import { choice, idParam } from '../lib/address-params'
import { Crossfade, listState } from './crossfade'
import { useLastPresent } from '../hooks/use-last-present'
import { useShownView } from '../hooks/use-shown-view'
import { PageContainer, PageHeader, PanelState } from './panel-ui'
import { Modal } from './panel-modal'

/** The «everyone» option of the person filter, which the state keeps as ''. */
const ALL_PEOPLE = 'all'

const VIEWS: { key: TaskView; label: string }[] = [
  { key: 'mine', label: 'Para mí' },
  { key: 'created', label: 'Las que asigné' },
  { key: 'all', label: 'Todo el equipo' },
]

const ADDRESS_FILTERS = { status: choice('estado', ['open', 'done'], 'open'), personId: idParam('persona') }

/** The views of each role: the whole team is for whoever manages the principal; an Owner is never assigned a task of
 * the office, so it has no "Para mí". */
function viewsFor(canManageOrg: boolean, isOwner: boolean): TaskView[] {
  if (isOwner) return ['created', 'all']
  return canManageOrg ? ['mine', 'created', 'all'] : ['mine', 'created']
}

export function TasksView() {
  const { data: profile } = useProfile()
  const { canManageOrg, isOwner } = useRole()
  // An Owner is never assigned tasks of the office: it opens on the whole team.
  const views = viewsFor(canManageOrg, isOwner)
  const [view, setView] = useUrlTab<TaskView>(views, isOwner ? 'all' : 'mine', 'vista')
  const [{ status, personId }, setFilters] = useAddressFilters(ADDRESS_FILTERS)
  const [editing, setEditing] = useState<Task | 'new' | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null)
  const shownDeleteTarget = useLastPresent(deleteTarget)
  // Nothing loads while an Owner's zone change left it without a principal (RequirePrincipal shows why).
  const tenantEnabled = useTenantQueriesEnabled()
  const { data: tasks, isLoading, isError } = useTasks({ view, status }, tenantEnabled)
  const { data: people = [] } = useTaskPeople(tenantEnabled)
  const { data: stats } = useTaskStats(tenantEnabled)
  const { remove } = useTaskActions()
  const newIds = useTaskVisit(tasks, view === 'mine' && status === 'open')

  const shown = useShownView({ view, status, personId })

  const visible = (tasks ?? []).filter(task => view === 'mine' || personId === null || task.assignedTo.id === personId)
  // A new task goes to whoever is being looked at, else to someone else of the office (never to an Owner, who is not
  // one of its people).
  const defaultAssigneeId =
    personId !== null
      ? personId
      : (people.find(person => person.id !== profile?.id)?.id ?? (isOwner ? undefined : profile?.id))

  function confirmDelete() {
    if (!deleteTarget) return
    remove.mutate(deleteTarget.id, {
      onSuccess: () => {
        toast.success('Tarea eliminada')
        setDeleteTarget(null)
      },
      onError: () => toast.error('No se pudo eliminar la tarea'),
    })
  }

  const personOptions = [
    { value: ALL_PEOPLE, label: 'Todas las personas' },
    ...people.map(person => ({ value: String(person.id), label: personName(person) })),
  ]

  return (
    <PageContainer>
      <PageHeader
        title="Tareas"
        icon={ListTodo}
        description="Lo que el equipo se deja para hacer: llamados para devolver, envíos y pendientes que no pasan por el bot."
        actions={
          <>
            <NetworkFilter showProducer={false} />
            {tenantEnabled && (
              <Button
                data-help="tareas-nueva"
                onClick={() => setEditing('new')}
                leftSection={<Plus className="size-4" />}
              >
                Nueva tarea
              </Button>
            )}
          </>
        }
      />

      <RequirePrincipal showFilter={false}>
        <Paper withBorder radius="md" className="overflow-hidden">
          <Group gap="xs" p="sm" className="border-b border-line-2">
            <SegmentedControl
              size="sm"
              classNames={{ label: 'max-[359px]:px-1' }}
              value={view}
              onChange={value => {
                setView(value as TaskView)
                setFilters({ personId: null })
              }}
              data={VIEWS.filter(item => views.includes(item.key)).map(item => ({
                value: item.key,
                label: (
                  <span className="flex items-center gap-1.5">
                    {item.label}
                    {item.key === 'mine' && (stats?.open ?? 0) > 0 && (
                      <Badge variant="light" size="xs" radius="sm" tt="none" className="font-mono tabular-nums">
                        {stats?.open}
                      </Badge>
                    )}
                  </span>
                ),
              }))}
            />

            <SegmentedControl
              size="sm"
              value={status}
              onChange={value => setFilters({ status: value as typeof status })}
              data={[
                { value: 'open', label: 'Por hacer' },
                { value: 'done', label: 'Hechas' },
              ]}
            />

            {view !== 'mine' && (
              <Select
                aria-label="Filtrar por persona"
                size="sm"
                w={200}
                data={personOptions}
                allowDeselect={false}
                value={personId === null ? ALL_PEOPLE : String(personId)}
                onChange={value => setFilters({ personId: !value || value === ALL_PEOPLE ? null : Number(value) })}
              />
            )}
          </Group>

          <Crossfade swapKey={listState({ isLoading, isError, isEmpty: visible.length === 0 })}>
            {isError ? (
              <PanelState kind="error" bare title="No se pudieron cargar las tareas." />
            ) : isLoading ? (
              <PanelState kind="loading" skeleton="rows" title="Cargando tareas…" />
            ) : visible.length === 0 ? (
              <PanelState
                kind="empty"
                bare
                icon={ListTodo}
                title={
                  status === 'done'
                    ? 'Todavía no hay tareas hechas.'
                    : view === 'mine'
                      ? 'No tenés tareas pendientes.'
                      : 'No hay tareas pendientes.'
                }
                action={
                  status === 'open' ? (
                    <Button
                      variant="default"
                      size="xs"
                      onClick={() => setEditing('new')}
                      leftSection={<Plus className="size-4" />}
                    >
                      Dejar una tarea
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <Crossfade swapKey={shown.key}>
                <ul className="divide-y divide-line-2">
                  {visible.map(task => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      isNew={view === 'mine' && (newIds.has(task.id) || task.seenAt === null)}
                      unseenByAssignee={view !== 'mine' && task.seenAt === null && task.assignedTo.id !== profile?.id}
                      canDelete={task.createdBy.id === profile?.id || canManageOrg}
                      onEdit={() => setEditing(task)}
                      onDelete={() => setDeleteTarget(task)}
                    />
                  ))}
                </ul>
              </Crossfade>
            )}
          </Crossfade>
        </Paper>
      </RequirePrincipal>

      {editing && (
        <TaskFormDialog
          key={editing === 'new' ? 'new' : editing.id}
          task={editing === 'new' ? undefined : editing}
          people={people}
          defaultAssigneeId={defaultAssigneeId}
          onClose={() => setEditing(null)}
        />
      )}

      <Modal
        opened={deleteTarget !== null}
        onClose={() => !remove.isPending && setDeleteTarget(null)}
        closeOnClickOutside={!remove.isPending}
        closeOnEscape={!remove.isPending}
        withCloseButton={false}
        centered
        title={<Text fw={600}>¿Eliminar esta tarea?</Text>}
      >
        <Text size="sm" c="dimmed">
          Se eliminará «{shownDeleteTarget?.title}» con sus respuestas. Si ya está resuelta, mejor marcala como hecha.
        </Text>
        <Group justify="flex-end" gap="xs" mt="lg">
          <Button variant="default" onClick={() => setDeleteTarget(null)} disabled={remove.isPending}>
            Cancelar
          </Button>
          <Button color="red" onClick={confirmDelete} loading={remove.isPending}>
            Sí, eliminar
          </Button>
        </Group>
      </Modal>
    </PageContainer>
  )
}
