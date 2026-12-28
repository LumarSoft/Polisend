import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { tasksService } from '@/services/tasks.service'
import { panelIdentityFor } from '@/lib/api-client'
import { MUTATION_KEYS, QUERY_KEYS } from '@/lib/query-keys'
import type { SaveTaskRequest, Task, TaskStatus, UpdateTaskRequest } from '@/types/api/tasks'
import { useAuth } from '../context/auth-context'
import { inOrder } from '../lib/in-order'
import { applyTaskStatus, type TaskStatusChange } from '../lib/record-changes'
import { changesAgain, keepChange, SHOWN_AT_ONCE, withChanges } from '../lib/shown-at-once'

export function useTaskActions() {
  const { token } = useAuth()
  const queryClient = useQueryClient()
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.tasksAll })
  }

  const create = useMutation({
    mutationFn: (data: SaveTaskRequest) => tasksService.create(token as string, data),
    onSuccess: refresh,
  })

  const update = useMutation({
    mutationFn: ({ id, data }: { id: number; data: UpdateTaskRequest }) =>
      tasksService.update(token as string, id, data),
    onSuccess: refresh,
  })

  const statusChange = useMutation({
    ...SHOWN_AT_ONCE,
    mutationKey: MUTATION_KEYS.taskStatus,
    mutationFn: ({ id, status, startedIn }: TaskStatusChange) =>
      inOrder(`task-${id}`, () => tasksService.update(token as string, id, { status }, startedIn)),
    onSuccess: async (_task, change) => {
      if (change.status === 'DONE') toast.success('Tarea hecha')
      await keepChange<Task[]>(queryClient, QUERY_KEYS.lists.tasks, tasks =>
        withChanges(tasks, [change], applyTaskStatus),
      )
    },
    onError: (_error, { title }) => toast.error(`No se pudo cambiar el estado de «${title}»`),
    onSettled: (_task, _error, change) => {
      if (!changesAgain(queryClient, MUTATION_KEYS.taskStatus, change)) refresh()
    },
  })

  /** Shows in the list right away (useTasks). */
  const setStatus = ({ id, title }: Task, status: TaskStatus) =>
    statusChange.mutate({
      id,
      title,
      status,
      completedAt: status === 'DONE' ? new Date().toISOString() : null,
      startedIn: panelIdentityFor(token),
    })

  const remove = useMutation({
    mutationFn: (id: number) => tasksService.remove(token as string, id),
    onSuccess: refresh,
  })

  const comment = useMutation({
    mutationFn: ({ id, body }: { id: number; body: string }) => tasksService.comment(token as string, id, body),
    onSuccess: refresh,
  })

  const markSeen = useMutation({
    mutationFn: () => tasksService.markSeen(token as string),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.tasksStats })
    },
  })

  return { create, update, setStatus, remove, comment, markSeen }
}
