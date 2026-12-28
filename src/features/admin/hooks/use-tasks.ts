import { useQuery } from '@tanstack/react-query'
import { tasksService } from '@/services/tasks.service'
import { MUTATION_KEYS, QUERY_KEYS } from '@/lib/query-keys'
import type { TasksQuery } from '@/types/api/tasks'
import { useAuth } from '../context/auth-context'
import { applyTaskStatus, type TaskStatusChange } from '../lib/record-changes'
import { withChanges } from '../lib/shown-at-once'
import { usePendingChanges } from './use-pending-changes'

export function useTasks(query: TasksQuery, enabled = true) {
  const { token } = useAuth()
  const changes = usePendingChanges<TaskStatusChange>(MUTATION_KEYS.taskStatus)
  return useQuery({
    queryKey: QUERY_KEYS.admin.tasks(query),
    queryFn: () => tasksService.list(token as string, query),
    select: tasks => withChanges(tasks, changes, applyTaskStatus),
    enabled: !!token && enabled,
    // Re-read on every visit: the global 5-min staleTime would open the list on
    // the copy kept from the last one until the next poll.
    staleTime: 0,
    // Someone may leave a task or a reply while the list is open.
    refetchInterval: 30_000,
  })
}

/** Open tasks assigned to me, for the menu badge. */
export function useTaskStats(enabled = true) {
  const { token } = useAuth()
  return useQuery({
    queryKey: QUERY_KEYS.admin.tasksStats,
    queryFn: () => tasksService.stats(token as string),
    enabled: !!token && enabled,
    refetchInterval: 20_000,
  })
}

/** People a task can be assigned to. */
export function useTaskPeople(enabled = true) {
  const { token } = useAuth()
  return useQuery({
    queryKey: QUERY_KEYS.admin.taskPeople,
    queryFn: () => tasksService.people(token as string),
    enabled: !!token && enabled,
  })
}
