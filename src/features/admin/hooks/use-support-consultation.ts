import { useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ApiError } from '@/lib/api-client'
import { QUERY_KEYS } from '@/lib/query-keys'
import { supportAssistantService } from '@/services/assistant.service'
import type { AssistantAttachment, AssistantConversation, SendAssistantMessageRequest } from '@/types/api/assistant'
import { useAuth } from '../context/auth-context'
import { apiErrorMessage } from '../lib/api-error-message'
import { useAssistant, type AssistantChannel } from './use-assistant'
import type { SupportFiles } from './use-support-files'

const SUPPORT: AssistantChannel = {
  service: supportAssistantService,
  listKey: QUERY_KEYS.admin.supportConsultations,
  conversationKey: QUERY_KEYS.admin.supportConsultation,
  resumes: false,
}

/** The question itself is wrong, or cannot go in that consultation: the team would not change it. */
const CORRECTABLE = [400, 404, 409, 413]

const isAbort = (error: Error) => error.name === 'AbortError'

interface SupportConsultationOptions {
  /** Off without a principal chosen: the assistant works over one, support does not need it. */
  enabled: boolean
  page: SendAssistantMessageRequest['page']
  text: string
  onTextChange: (text: string) => void
  files: SupportFiles
  /** Goes on to the team: the person asked for it, or nobody else can answer. */
  onTeam: () => void
  onAnswered: () => void
}

/**
 * The first step of the support chat: what the person asks, answered by the assistant. A question it cannot take goes to
 * the team as it was written, files included: whoever needs help never has to write it twice.
 */
export function useSupportConsultation({
  enabled,
  page,
  text,
  onTextChange,
  files,
  onTeam,
  onAnswered,
}: SupportConsultationOptions) {
  const { token } = useAuth()
  const queryClient = useQueryClient()
  const assistant = useAssistant(page, enabled, SUPPORT)
  const [uploading, setUploading] = useState(false)
  /** What was asked and is not saved in the API: it goes back to the box, or on to the team. */
  const unsaved = useRef<{ text: string; files: File[] } | null>(null)
  /** Changes with the consultation on screen: files on their way up for another one are not asked in this one. */
  const visit = useRef(0)

  const giveBack = () => {
    if (!unsaved.current) return
    onTextChange(unsaved.current.text)
    files.restore(unsaved.current.files)
    unsaved.current = null
    // Its bubble goes: the question is in the box again.
    assistant.open(assistant.conversationId)
  }

  const refuse = (error: Error) => {
    if (error instanceof ApiError && error.status === 401) return
    giveBack()
    if (error instanceof ApiError && CORRECTABLE.includes(error.status)) {
      toast.error(apiErrorMessage(error, 'No se pudo enviar. Intentá de nuevo.'))
    } else onTeam()
  }

  const deliver = async (question: string, attachments: AssistantAttachment[], sent: File[]) => {
    unsaved.current = { text: question, files: sent }
    const refused = await assistant.send(question, attachments, () => {
      unsaved.current = null
    })
    if (!refused) onAnswered()
    else if (!isAbort(refused)) refuse(refused)
  }

  const ask = async () => {
    const question = text.trim()
    const sent = files.ready
    if (!token || uploading || assistant.streaming || (!question && sent.length === 0)) return
    const at = visit.current
    let attachments: AssistantAttachment[]
    setUploading(true)
    try {
      attachments = await Promise.all(sent.map(file => supportAssistantService.upload(token, file)))
    } catch (error) {
      if (visit.current === at) refuse(error as Error)
      return
    } finally {
      setUploading(false)
    }
    if (visit.current !== at) return
    onTextChange('')
    files.clear()
    await deliver(question, attachments, sent)
  }

  const resolve = useMutation({
    mutationFn: (id: number) => supportAssistantService.resolve(token as string, id),
    onSuccess: ({ id, resolvedAt }) => {
      queryClient.setQueryData<AssistantConversation>(
        SUPPORT.conversationKey(id),
        current => current && { ...current, resolvedAt },
      )
      void queryClient.invalidateQueries({ queryKey: SUPPORT.listKey })
    },
    onError: error => toast.error(apiErrorMessage(error)),
  })

  return {
    assistant,
    /** The files are on their way up: the question goes after them. */
    uploading,
    ask,
    /** The last question again, after an error or after stopping its answer. */
    askAgain: () => {
      const { live } = assistant
      if (live && !live.streaming) void deliver(live.question, live.attachments, unsaved.current?.files ?? [])
    },
    /** A question written by the chat itself: a suggested next step, undoing a change. */
    askThis: (question: string) => void deliver(question, [], []),
    resolve: () => assistant.conversationId !== null && resolve.mutate(assistant.conversationId),
    resolving: resolve.isPending,
    /** On to the team, without waiting for the answer being written. */
    talkToTeam: () => {
      visit.current += 1
      assistant.stop()
      giveBack()
      onTeam()
    },
    /** Shows a consultation, or a new one. */
    show: (id: number | null) => {
      visit.current += 1
      unsaved.current = null
      assistant.open(id)
    },
  }
}

export type SupportConsultationState = ReturnType<typeof useSupportConsultation>
