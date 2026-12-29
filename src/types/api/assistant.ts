/** One line of an action card: what changes, from what to what (null = empty). */
export interface AssistantActionChange {
  label: string
  before: string | null
  after: string | null
}

/** What a card shows before anyone confirms it. */
export interface AssistantActionPreview {
  title: string
  /** What it applies to: "Toda la organización", "+54 9 341 … · Centro". */
  target: string
  changes: AssistantActionChange[]
  /** Who else it reaches, warnings. */
  notes: string[]
  /** The confirm button: "Cambiar la cuenta". */
  confirmLabel: string
}

export type AssistantActionStatus = 'pending' | 'confirmed' | 'cancelled' | 'failed' | 'expired'

/**
 * A change the assistant prepared. Nothing changes until the person taps the
 * confirm button; then the API runs it with the person's own permissions.
 */
export interface AssistantAction {
  id: number
  type: string
  status: AssistantActionStatus
  /** Confirmed, and the API kept what it replaced: the card offers to undo it. */
  undoable: boolean
  preview: AssistantActionPreview
  /** Once confirmed: what was done. */
  summary: string | null
  /** Where to see it: "Ver en Configuración". */
  link: { route: string; label: string } | null
  error: string | null
  expiresAt: string
}

/**
 * A message of a saved conversation. The assistant's content is Spanish with
 * light markdown (`**negrita**`, `- ` lists, line breaks) and links the panel
 * turns into buttons: `[Juan Pérez](asegurado:123)` (a client's file),
 * `[Ir a Configuración](pantalla:configuracion)` (a screen) and
 * `[Mostrame en pantalla](recorrido:cargar-rechazos)` (an on-screen guide).
 */
export interface AssistantMessage {
  id: number
  role: 'user' | 'assistant'
  content: string
  /** The steps it took to answer ("Revisando los datos de pago"). */
  steps: string[]
  actions: AssistantAction[]
  /** A question's photos and PDFs. */
  attachments?: AssistantAttachment[]
  /** An answer's charts and tables, drawn from what its tools returned. */
  visuals?: AssistantVisual[]
  /** The person's rating of an answer. */
  feedback?: AssistantFeedback | null
  createdAt: string
}

export type AssistantFeedback = 'up' | 'down'

/** A column of a visual: the first ones name each row (a producer, a month); the rest are values. */
export interface AssistantVisualColumn {
  key: string
  /** The measure ("Importe"), or the dimension that names each row. */
  label: string
  format: 'text' | 'count' | 'money' | 'percent'
  /** The metric it belongs to ("Deuda por cobrar"), when the visual shows more than one. */
  group?: string
}

export type AssistantVisualRow = Record<string, string | number | null>

/**
 * Data the panel draws under an answer: a ranking as bars, a series as a line,
 * a breakdown as a table, totals as figures. Built by the API from what a tool
 * returned, never from the model's text, so the numbers are the tool's.
 */
export interface AssistantVisual {
  id: string
  kind: 'bars' | 'line' | 'table' | 'kpis'
  title: string
  subtitle?: string
  columns: AssistantVisualColumn[]
  rows: AssistantVisualRow[]
  /** The columns drawn as bars or lines. */
  series: string[]
  totals?: AssistantVisualRow
  comparison?: {
    label: string
    values: AssistantVisualRow
    change: Record<string, { absolute: number; percent: number | null }>
  }
  /** Data freshness, days without data, what was cut. */
  notes: string[]
}

/** A photo or PDF attached to a question, as the API keeps it. */
export interface AssistantAttachment {
  id: number
  kind: 'image' | 'pdf'
  name: string
  size: number
  pages: number | null
  /** A signed link to the file (valid for some hours), API-relative. */
  url: string
}

export interface AssistantConversationSummary {
  id: number
  title: string
  updatedAt: string
}

export interface AssistantConversation {
  id: number
  title: string
  /** Of the support chat's only: when the person said it was solved. */
  resolvedAt?: string | null
  messages: AssistantMessage[]
}

/** A sheet open on screen: the assistant reads it with its own tools, so only its kind and id travel. */
export interface AssistantOpenRecord {
  kind: 'asegurado' | 'numero' | 'siniestro' | 'lead' | 'cotizacion' | 'chat'
  id: number
}

export interface SendAssistantMessageRequest {
  /** Without it, a new conversation starts. */
  conversationId?: number
  content: string
  /** The screen the person is on and the sheet open on it, so "esto" and "este cliente" mean something. */
  page?: { route?: string; screen?: string; record?: AssistantOpenRecord }
  /** Files uploaded with `assistantService.upload`, at most 4; with them, `content` may be empty. */
  attachments?: number[]
}

/** A step the assistant is taking right now. */
export interface AssistantStep {
  id: string
  label: string
  state: 'running' | 'done'
}

/** What the answer stream sends, in this order: conversation?, then step/delta/action/visual, then done or error. */
export type AssistantStreamEvent =
  | { event: 'conversation'; data: AssistantConversationSummary }
  | { event: 'step'; data: AssistantStep }
  | { event: 'delta'; data: { text: string } }
  | { event: 'action'; data: AssistantAction }
  | { event: 'visual'; data: AssistantVisual }
  | { event: 'done'; data: { conversationId: number; message: AssistantMessage } }
  | { event: 'error'; data: { message: string } }

export interface ConfirmAssistantActionResponse {
  action: AssistantAction
  /** The panel caches to refresh: the second part of their keys (['admin', tag, …]). */
  refresh: string[]
}
