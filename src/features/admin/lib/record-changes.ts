import type { PanelIdentity } from '@/lib/api-client'
import type { AdminSiniestroDetail, UpdateSiniestroInput } from '@/services/siniestros.service'
import type { NovedadItem } from '@/types/api/novedades'
import type { SolicitudDetail, SolicitudKind, SolicitudListItem, SolicitudStatus } from '@/types/api/solicitudes'
import type { Task, TaskStatus } from '@/types/api/tasks'

// The changes of a record's state that show at once (`shown-at-once.ts`): what each one carries, and the record as the
// API leaves it, which is what the lists and the record itself show until the API answers.

interface RecordChange {
  /** The record's. */
  id: number
  /** Whose panel it was made in (see `startedIn` in api-client.ts). */
  startedIn: PanelIdentity
}

export interface TaskStatusChange extends RecordChange {
  title: string
  status: TaskStatus
  completedAt: string | null
}

export function applyTaskStatus(task: Task, { status, completedAt }: TaskStatusChange): Task {
  return { ...task, status, completedAt }
}

export interface SiniestroChange extends RecordChange {
  data: Required<UpdateSiniestroInput>
}

export function applySiniestroChange(siniestro: AdminSiniestroDetail, { data }: SiniestroChange): AdminSiniestroDetail {
  return { ...siniestro, status: data.status, insurerClaimNumber: data.insurerClaimNumber.trim() || null }
}

export interface SolicitudChange extends RecordChange {
  kind: SolicitudKind
  contactName: string
  data: { status: SolicitudStatus; notes: string }
}

/** A lead and an online quote can share the id. */
export function applySolicitudChange<S extends SolicitudListItem | SolicitudDetail>(
  solicitud: S,
  { kind, data }: SolicitudChange,
): S {
  if (solicitud.kind !== kind) return solicitud
  return { ...solicitud, status: data.status, ...('notes' in solicitud ? { notes: data.notes } : {}) }
}

export interface MatterChange extends RecordChange {
  title: string
  data: Partial<Pick<NovedadItem, 'category' | 'status' | 'readAt'>>
}

export function applyMatterChange(matter: NovedadItem, { data }: MatterChange): NovedadItem {
  return { ...matter, ...data }
}
