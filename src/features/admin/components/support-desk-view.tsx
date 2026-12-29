'use client'

import { useState } from 'react'
import { MessagesSquare, Search } from 'lucide-react'
import { Badge, SegmentedControl, Text, TextInput } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { cn } from '@/lib/utils'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import type { PlatformSupportCase, SupportCaseStatus } from '@/types/api/support-cases'
import { useAddressFilters, useAddressRecord } from '../hooks/use-address'
import { useBackLayer } from '../hooks/use-back-layer'
import { useListPage, useListPager } from '../hooks/use-list-page'
import { usePlatformSupportCases, useSupportAssistantStats } from '../hooks/use-platform-support'
import { useShownView } from '../hooks/use-shown-view'
import { choice } from '../lib/address-params'
import { listTime } from '../lib/inbox-format'
import { setUrlParams } from '../lib/panel-history'
import { topicLabel } from '../lib/support-cases'
import { Crossfade, listState } from './crossfade'
import { ListPagination } from './list-pagination'
import { PanelState } from './panel-ui'
import { UnreadCount } from './support-case-list'
import { SupportDeskCase } from './support-desk-case'

const PAGE_SIZE = 25

/** On a phone or an upright tablet there is room for the list or for the case (`lg`). */
const CASE_COVERS_LIST = '(max-width: 1023px)'

const ADDRESS_FILTERS = {
  status: choice<'abiertos' | 'cerrados'>('estado', ['abiertos', 'cerrados'], 'abiertos'),
}

const STATUS: Record<'abiertos' | 'cerrados', SupportCaseStatus> = { abiertos: 'OPEN', cerrados: 'CLOSED' }

function CaseRow({ item, active, onSelect }: { item: PlatformSupportCase; active: boolean; onSelect: () => void }) {
  const last = item.lastMessage
  const preview = last?.content || (last?.files ? 'Archivo adjunto' : item.subject)
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={active || undefined}
      className={cn(
        'flex w-full flex-col gap-1 px-4 py-3 text-left transition-colors outline-none hover:bg-accent/60 focus-visible:bg-accent',
        active && 'bg-ember-soft hover:bg-ember-soft',
      )}
    >
      <span className="flex items-baseline gap-2">
        <span
          className={cn(
            'min-w-0 flex-1 truncate text-[14px] text-ink',
            item.unread > 0 ? 'font-semibold' : 'font-medium',
          )}
        >
          {item.user.name ?? item.user.email}
        </span>
        <span className="shrink-0 text-[12px] text-faint">{listTime(item.lastMessageAt)}</span>
      </span>
      <span className="truncate text-[12.5px] text-faint">
        {item.organization.name} · {topicLabel(item.topic)}
      </span>
      <span className="flex items-center gap-2">
        <span className={cn('min-w-0 flex-1 truncate text-[13px]', item.unread > 0 ? 'text-ink-2' : 'text-faint')}>
          {last?.side === 'TEAM' && 'Soporte: '}
          {preview}
        </span>
        <UnreadCount count={item.unread} />
      </span>
    </button>
  )
}

/** What did not get here: the questions the assistant answered this month, only how many. */
function AssistantAttended() {
  const { data } = useSupportAssistantStats()
  if (!data?.answered) return null
  const { answered, resolved, passed } = data
  return (
    <p className="shrink-0 border-t border-line-2 px-4 py-2.5 text-[12.5px] leading-snug text-faint">
      Este mes el asistente contestó {answered} {answered === 1 ? 'consulta' : 'consultas'}: {resolved}{' '}
      {resolved === 1 ? 'resuelta' : 'resueltas'} y {passed} {passed === 1 ? 'pasó' : 'pasaron'} a soporte.
    </p>
  )
}

/**
 * Ayuda › Soporte: every organization's cases, for the platform's operator and its partner. The list on one side and the
 * case picked on the other, with what the person let us see next to the chat.
 */
export function SupportDeskView() {
  const covers = useMediaQuery(CASE_COVERS_LIST, false, { getInitialValueInEffect: false })
  const { id: selectedId, open: openCase, close: closeCase } = useAddressRecord('caso')
  // Where the case covers the list, Back goes to the list. Next to it, picking one after another leaves no trail.
  const select = (id: number) => (covers ? openCase(id) : setUrlParams({ caso: String(id) }))
  useBackLayer(covers && selectedId !== null, closeCase, { ownStep: false })

  const [{ status }, setFilters] = useAddressFilters(ADDRESS_FILTERS)
  const page = useListPage()
  const [typed, setTyped] = useState('')
  const search = useDebouncedValue(typed.trim(), 350)
  const { data, isLoading, isError, isPlaceholderData, refetch } = usePlatformSupportCases({
    status: STATUS[status],
    search,
    page,
    pageSize: PAGE_SIZE,
  })
  const { goTo, topRef } = useListPager(isPlaceholderData ? undefined : data?.totalPages)
  const shown = useShownView({ status, page }, isPlaceholderData)
  const cases = data?.data ?? []

  const countOf = (value: 'abiertos' | 'cerrados') => data?.counts[value === 'abiertos' ? 'open' : 'closed'] ?? 0
  const tab = (value: 'abiertos' | 'cerrados', label: string) => ({
    value,
    label: (
      <span className="flex items-center justify-center gap-1.5">
        {label}
        <Badge size="sm" variant="light" color="gray" radius="sm" className="shrink-0 font-mono">
          {countOf(value)}
        </Badge>
      </span>
    ),
  })

  return (
    // As tall as what is left under the top bar: the list and the chat scroll on their own.
    <div className="flex h-[calc(100svh-56px)] min-h-0">
      <aside
        className={cn(
          'min-h-0 w-full flex-col border-line-2 lg:flex lg:w-[300px] lg:shrink-0 lg:border-r xl:w-[340px]',
          selectedId === null ? 'flex' : 'hidden',
        )}
      >
        <div className="flex shrink-0 flex-col gap-2.5 border-b border-line-2 px-4 py-3">
          <SegmentedControl
            fullWidth
            size="sm"
            value={status}
            onChange={value => setFilters({ status: value === 'cerrados' ? 'cerrados' : 'abiertos' })}
            data={[tab('abiertos', 'Abiertos'), tab('cerrados', 'Cerrados')]}
            aria-label="Estado de los casos"
          />
          <TextInput
            size="sm"
            value={typed}
            onChange={event => {
              setTyped(event.target.value)
              if (page > 1) goTo(1)
            }}
            placeholder="Buscar persona, organización o problema"
            aria-label="Buscar casos"
            leftSection={<Search className="size-3.5" />}
            classNames={{ input: 'touch:h-[44px] touch:text-[16px]' }}
          />
        </div>
        <Crossfade fill swapKey={listState({ isLoading, isError: isError && !data, isEmpty: cases.length === 0 })}>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div ref={topRef} />
            {isLoading && <PanelState kind="loading" skeleton="rows" bare />}
            {isError && !data && (
              <PanelState kind="error" bare title="No se pudieron cargar los casos." onRetry={() => void refetch()} />
            )}
            {data && cases.length === 0 && (
              <PanelState
                kind="empty"
                bare
                icon={MessagesSquare}
                title={
                  search
                    ? 'Ningún caso coincide.'
                    : status === 'abiertos'
                      ? 'No hay casos abiertos.'
                      : 'No hay casos cerrados.'
                }
                hint={
                  search || status === 'cerrados'
                    ? undefined
                    : 'Cuando alguien escriba a soporte, aparece acá y te llega un mail.'
                }
              />
            )}
            <Crossfade swapKey={shown.key}>
              <ul className={cn('divide-y divide-line-2 transition-opacity', isPlaceholderData && 'opacity-60')}>
                {cases.map(item => (
                  <li key={item.id}>
                    <CaseRow item={item} active={item.id === selectedId} onSelect={() => select(item.id)} />
                  </li>
                ))}
              </ul>
            </Crossfade>
            {data && data.totalPages > 1 && (
              <ListPagination
                page={data.page}
                pageSize={data.pageSize}
                total={data.total}
                totalPages={data.totalPages}
                noun={['caso', 'casos']}
                onPageChange={goTo}
                disabled={isPlaceholderData}
                className="border-t border-line-2 px-4 py-3"
              />
            )}
          </div>
        </Crossfade>
        <AssistantAttended />
      </aside>

      <main className={cn('min-h-0 min-w-0 flex-1 flex-col lg:flex', selectedId === null ? 'hidden' : 'flex')}>
        <Crossfade fill swapKey={selectedId === null ? 'none' : `case-${selectedId}`}>
          {selectedId === null ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center max-lg:hidden">
              <MessagesSquare className="size-9 text-faint" strokeWidth={1.5} />
              <Text size="sm" c="dimmed" maw={320}>
                Elegí un caso para leerlo y responder.
              </Text>
            </div>
          ) : (
            <SupportDeskCase id={selectedId} onBack={closeCase} />
          )}
        </Crossfade>
      </main>
    </div>
  )
}
