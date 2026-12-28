'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Button, Group, Select, Text, Textarea } from '@mantine/core'
import { cn } from '@/lib/utils'
import {
  PROPOSAL_STATUSES,
  PROPOSAL_STATUS_LABEL,
  type PlatformProposal,
  type PlatformProposalFilter,
  type ProposalStatus,
} from '@/types/api/improvements'
import { useListPage, useListPager } from '../hooks/use-list-page'
import { usePlatformProposals, useUpdateProposal } from '../hooks/use-proposals'
import { useShownView } from '../hooks/use-shown-view'
import { Crossfade, listState } from './crossfade'
import { ListPagination } from './list-pagination'
import { ProposalCard } from './proposal-card'
import { PanelState } from './panel-ui'
import { choice } from '../lib/address-params'
import { useAddressFilters } from '../hooks/use-address'

const PAGE_SIZE = 10

function ProposalAnswer({ proposal }: { proposal: PlatformProposal }) {
  const update = useUpdateProposal()
  const [status, setStatus] = useState<ProposalStatus>(proposal.status)
  const [response, setResponse] = useState(proposal.response ?? '')
  const dirty = status !== proposal.status || response.trim() !== (proposal.response ?? '')

  const save = () =>
    update.mutate(
      { id: proposal.id, data: { status, response } },
      {
        onSuccess: () => toast.success('Propuesta actualizada'),
        onError: () => toast.error('No se pudo guardar la propuesta'),
      },
    )

  return (
    <div className="flex flex-col gap-2 border-t border-line-2 pt-3">
      <Textarea
        value={response}
        maxLength={5000}
        rows={2}
        size="sm"
        onChange={e => setResponse(e.target.value)}
        placeholder="Respuesta para la organización (la ven todos)"
        aria-label="Respuesta"
      />
      <Group gap="xs">
        <Select
          size="sm"
          allowDeselect={false}
          value={status}
          onChange={value => value && setStatus(value as ProposalStatus)}
          aria-label="Estado"
          data={PROPOSAL_STATUSES.map(s => ({ value: s, label: PROPOSAL_STATUS_LABEL[s] }))}
          w={200}
        />
        <Button size="xs" disabled={!dirty} loading={update.isPending} onClick={save} ml="auto">
          Guardar
        </Button>
      </Group>
    </div>
  )
}

const ADDRESS_FILTERS = { filter: choice<PlatformProposalFilter>('ver', ['open', 'all'], 'open') }

/** Lumar (OWNER): every organization's proposals, to answer and move through the statuses. */
export function PlatformProposalsView() {
  const [{ filter }, setFilters] = useAddressFilters(ADDRESS_FILTERS)
  const page = useListPage()
  const {
    data: result,
    isLoading,
    isError,
    isPlaceholderData,
  } = usePlatformProposals({ page, pageSize: PAGE_SIZE, filter })
  const { goTo, topRef } = useListPager(isPlaceholderData ? undefined : result?.totalPages)
  const shown = useShownView({ filter, page }, isPlaceholderData)

  const visible = result?.data ?? []

  return (
    <div ref={topRef} className="flex scroll-mt-20 flex-col gap-3">
      <Text size="sm" c="dimmed">
        Lo que proponen las organizaciones. Tu respuesta y el estado los ve todo el equipo que propuso.
      </Text>
      <Group gap={6}>
        {(
          [
            { key: 'open', label: 'Abiertas', count: result?.counts.open ?? 0 },
            { key: 'all', label: 'Todas', count: result?.counts.all ?? 0 },
          ] as const
        ).map(chip => (
          <Button
            key={chip.key}
            size="compact-sm"
            variant={filter === chip.key ? 'light' : 'default'}
            aria-pressed={filter === chip.key}
            onClick={() => setFilters({ filter: chip.key })}
            fw={500}
            rightSection={<span className="font-mono tabular-nums opacity-70">{chip.count}</span>}
          >
            {chip.label}
          </Button>
        ))}
      </Group>

      <Crossfade swapKey={listState({ isLoading, isError, isEmpty: visible.length === 0 })}>
        {isLoading && <PanelState kind="loading" skeleton="rows" />}
        {isError && <PanelState kind="error" title="No se pudieron cargar las propuestas." />}
        {!isLoading && !isError && visible.length === 0 && (
          <PanelState kind="empty" title="No hay propuestas en esta lista." />
        )}
        <Crossfade swapKey={shown.key}>
          <div className={cn('flex flex-col gap-3 transition-opacity', isPlaceholderData && 'opacity-60')}>
            {visible.map(proposal => (
              <ProposalCard key={proposal.id} proposal={proposal} meta={<span>· {proposal.producer.name}</span>}>
                <ProposalAnswer key={`${proposal.id}-${proposal.status}-${proposal.response}`} proposal={proposal} />
              </ProposalCard>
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
            className="mt-3"
          />
        )}
      </Crossfade>
    </div>
  )
}
