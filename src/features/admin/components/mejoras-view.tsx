'use client'

import { Play } from 'lucide-react'
import { Button, Group, Text } from '@mantine/core'
import { cn } from '@/lib/utils'
import { IMPROVEMENT_AREAS, IMPROVEMENT_AREA_LABEL, type Improvement } from '@/types/api/improvements'
import { useImprovements } from '../hooks/use-improvements'
import { useImprovementsVisit } from '../hooks/use-improvements-visit'
import { useListPage, useListPager } from '../hooks/use-list-page'
import { useRole } from '../hooks/use-role'
import { hasGuide, playGuide } from '../lib/improvement-guides'
import { ImprovementCard } from './improvement-card'
import { ImprovementGuidesShelf } from './improvement-guides-shelf'
import { ListPagination } from './list-pagination'
import { Crossfade, listState } from './crossfade'
import { useShownView } from '../hooks/use-shown-view'
import { PanelState } from './panel-ui'
import { optionalChoice } from '../lib/address-params'
import { useAddressFilters } from '../hooks/use-address'

const PAGE_SIZE = 10

const ADDRESS_FILTERS = { area: optionalChoice('area', IMPROVEMENT_AREAS) }

const MONTH_FORMAT = new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' })

function monthOf(improvement: Improvement): string {
  const iso = improvement.releasedOn ?? improvement.publishedAt ?? ''
  const label = iso ? MONTH_FORMAT.format(new Date(iso)) : ''
  return label.charAt(0).toUpperCase() + label.slice(1)
}

/** Consecutive improvements of the same month, in the order the API sorted them (newest first). */
function groupByMonth(improvements: Improvement[]): { month: string; items: Improvement[] }[] {
  const groups: { month: string; items: Improvement[] }[] = []
  for (const improvement of improvements) {
    const month = monthOf(improvement)
    const last = groups.at(-1)
    if (last?.month === month) last.items.push(improvement)
    else groups.push({ month, items: [improvement] })
  }
  return groups
}

function isNewSince(improvement: Improvement, previousVisitAt: string | null | undefined): boolean {
  if (previousVisitAt === undefined || !improvement.publishedAt) return false
  return previousVisitAt === null || improvement.publishedAt > previousVisitAt
}

export function MejorasView() {
  const [{ area }, setFilters] = useAddressFilters(ADDRESS_FILTERS)
  const page = useListPage()
  const { data: result, isLoading, isError, isPlaceholderData } = useImprovements({ page, pageSize: PAGE_SIZE, area })
  // The "new" marks are per user: an Owner moving between principals would mix them, so it has none.
  const { isOwner } = useRole()
  const { previousVisitAt, newCount } = useImprovementsVisit(!isOwner)
  const { goTo, topRef } = useListPager(isPlaceholderData ? undefined : result?.totalPages)
  const shown = useShownView({ area, page }, isPlaceholderData)

  const improvements = result?.data ?? []
  const areaCounts = result?.areaCounts
  const totalPublished = areaCounts ? Object.values(areaCounts).reduce((sum, n) => sum + n, 0) : 0
  const areas = IMPROVEMENT_AREAS.filter(a => (areaCounts?.[a] ?? 0) > 0)

  return (
    <div ref={topRef} className="scroll-mt-20">
      <Text size="sm" c="dimmed" mb="md">
        Lo que fuimos cambiando en el bot y en el panel.
        {!isOwner &&
          newCount > 0 &&
          ` ${newCount === 1 ? 'Hay 1 nueva' : `Hay ${newCount} nuevas`} desde tu última visita.`}
      </Text>

      <ImprovementGuidesShelf />

      {areas.length > 1 && (
        <Group gap={6} mb="md">
          {[
            { key: undefined, label: 'Todas', count: totalPublished },
            ...areas.map(a => ({ key: a, label: IMPROVEMENT_AREA_LABEL[a], count: areaCounts?.[a] ?? 0 })),
          ].map(chip => (
            <Button
              key={chip.key ?? 'all'}
              size="compact-sm"
              variant={area === chip.key ? 'light' : 'default'}
              aria-pressed={area === chip.key}
              onClick={() => setFilters({ area: chip.key })}
              fw={500}
              rightSection={<span className="font-mono tabular-nums opacity-70">{chip.count}</span>}
            >
              {chip.label}
            </Button>
          ))}
        </Group>
      )}

      <Crossfade swapKey={listState({ isLoading, isError, isEmpty: totalPublished === 0 })}>
        {isLoading && <PanelState kind="loading" skeleton="rows" />}

        {isError && <PanelState kind="error" title="No se pudieron cargar las mejoras. Probá de nuevo en un rato." />}

        {!isLoading && !isError && totalPublished === 0 && (
          <PanelState
            kind="empty"
            title="Todavía no hay mejoras publicadas. Cuando hagamos cambios los vas a ver acá."
          />
        )}

        <Crossfade swapKey={shown.key}>
          <div className={cn('flex flex-col gap-6 transition-opacity', isPlaceholderData && 'opacity-60')}>
            {groupByMonth(improvements).map(group => (
              <section key={group.month} className="flex flex-col gap-3">
                <Text component="h2" fz={11} fw={600} tt="uppercase" lts="0.08em" c="dimmed">
                  {group.month}
                </Text>
                {group.items.map(improvement => (
                  <ImprovementCard
                    key={improvement.id}
                    improvement={improvement}
                    isNew={!isOwner && isNewSince(improvement, previousVisitAt)}
                    actions={
                      hasGuide(improvement) ? (
                        <Button
                          variant="default"
                          size="xs"
                          onClick={() => playGuide(improvement)}
                          leftSection={<Play className="size-3.5 fill-current" />}
                        >
                          Ver paso a paso
                        </Button>
                      ) : undefined
                    }
                  />
                ))}
              </section>
            ))}
          </div>
        </Crossfade>

        {result && (
          <ListPagination
            page={result.page}
            pageSize={result.pageSize}
            total={result.total}
            totalPages={result.totalPages}
            noun={['mejora', 'mejoras']}
            onPageChange={goTo}
            disabled={isPlaceholderData}
            className="mt-6"
          />
        )}
      </Crossfade>
    </div>
  )
}
