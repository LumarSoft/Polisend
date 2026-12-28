'use client'

import { useState, type FormEvent } from 'react'
import { Lightbulb, Send } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Group, Paper, Text, TextInput, Textarea } from '@mantine/core'
import { cn } from '@/lib/utils'
import { useListPage, useListPager } from '../hooks/use-list-page'
import { useCreateProposal, useProposals } from '../hooks/use-proposals'
import { useShownView } from '../hooks/use-shown-view'
import { Crossfade, listState } from './crossfade'
import { ListPagination } from './list-pagination'
import { ProposalCard } from './proposal-card'
import { PanelState } from './panel-ui'
import { PAGE_PARAM } from '../lib/address-params'
import { useSetAddress } from '../hooks/use-address'

const PAGE_SIZE = 10

const DESCRIPTION_MAX = 5000
/** Room left at the end of the detail for the line that names the screen it was sent from. */
const SCREEN_NOTE_ROOM = 100

interface ProposalFormProps {
  onCreated: () => void
  /** The panel screen the person was on, added to the detail so Lumar knows what it is about. */
  screen?: string
  /** Inside a dialog: no card around it and no heading (the dialog has its own). */
  bare?: boolean
  /** Extra action on the thank-you toast, like opening the board from anywhere in the panel. */
  toastAction?: { label: string; onClick: () => void }
}

export function ProposalForm({ onCreated, screen, bare = false, toastAction }: ProposalFormProps) {
  const create = useCreateProposal()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !description.trim()) {
      toast.error('Completá el título y el detalle.')
      return
    }
    const detail = screen ? `${description.trim()}\n\n(Enviada desde la pantalla «${screen}»)` : description
    create.mutate(
      { title, description: detail },
      {
        onSuccess: () => {
          toast.success('¡Gracias! Le llegó tu propuesta a Lumar.', {
            description: 'Te avisamos en Mejoras cuando la respondamos.',
            action: toastAction,
          })
          setTitle('')
          setDescription('')
          onCreated()
        },
        onError: () => toast.error('No se pudo enviar. Intentá de nuevo.'),
      },
    )
  }

  return (
    <Paper
      component="form"
      data-help="propuesta-form"
      onSubmit={handleSubmit}
      withBorder={!bare}
      radius="md"
      p={bare ? 0 : 'md'}
      className={cn('flex flex-col gap-3', bare && 'bg-transparent')}
    >
      {!bare && (
        <Text component="h2" fz={14} fw={600} className="flex items-center gap-2">
          <Lightbulb className="size-4 text-ember-2" /> Proponer una mejora
        </Text>
      )}
      <TextInput
        id="proposal-title"
        label="¿Qué te gustaría que cambie?"
        size="sm"
        data-autofocus={bare || undefined}
        value={title}
        maxLength={140}
        onChange={e => setTitle(e.target.value)}
        placeholder="Ej.: Que el bot me avise al celular cuando alguien pide un asesor"
      />
      <Textarea
        id="proposal-description"
        label="Contanos el detalle"
        size="sm"
        value={description}
        maxLength={screen ? DESCRIPTION_MAX - SCREEN_NOTE_ROOM : DESCRIPTION_MAX}
        rows={4}
        onChange={e => setDescription(e.target.value)}
        placeholder="Qué pasa hoy, por qué molesta y, si tenés, un ejemplo de un chat o de un cliente."
      />
      <Group justify="flex-end">
        <Button
          data-help="propuesta-enviar"
          type="submit"
          loading={create.isPending}
          leftSection={<Send className="size-4" />}
        >
          Enviar propuesta
        </Button>
      </Group>
    </Paper>
  )
}

/** The organization's shared board: propose, and see every proposal with its status and Lumar's answer. */
export function ProposalsBoard() {
  const page = useListPage()
  const setAddress = useSetAddress()
  const { data: result, isLoading, isError, isPlaceholderData } = useProposals({ page, pageSize: PAGE_SIZE })
  const { goTo, topRef } = useListPager(isPlaceholderData ? undefined : result?.totalPages)
  const shown = useShownView({ page }, isPlaceholderData)

  return (
    <div className="flex flex-col gap-4">
      <Text size="sm" c="dimmed">
        Todo el equipo ve las propuestas, en qué estado están y lo que respondemos. Antes de proponer, fijate si ya
        está.
      </Text>
      {/* A new proposal goes first, so show the first page where it landed. */}
      <ProposalForm onCreated={() => setAddress({ [PAGE_PARAM.name]: null })} />

      <div ref={topRef} className="scroll-mt-20">
        <Crossfade swapKey={listState({ isLoading, isError, isEmpty: result?.total === 0 })}>
          {isLoading && <PanelState kind="loading" skeleton="rows" />}
          {isError && <PanelState kind="error" title="No se pudieron cargar las propuestas." />}
          {result && result.total === 0 && (
            <PanelState kind="empty" title="Todavía no hay propuestas. ¡Sé el primero!" />
          )}
          <Crossfade swapKey={shown.key}>
            <div className={cn('flex flex-col gap-3 transition-opacity', isPlaceholderData && 'opacity-60')}>
              {result?.data.map(proposal => (
                <ProposalCard key={proposal.id} proposal={proposal} />
              ))}
            </div>
          </Crossfade>
          {result && (
            <ListPagination
              page={result.page}
              pageSize={result.pageSize}
              total={result.total}
              totalPages={result.totalPages}
              noun={['propuesta', 'propuestas']}
              onPageChange={goTo}
              disabled={isPlaceholderData}
              className="mt-4"
            />
          )}
        </Crossfade>
      </div>
    </div>
  )
}
