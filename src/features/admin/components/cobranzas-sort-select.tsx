import type { ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button, Group, Select, Text } from '@mantine/core'
import type { CobranzaSort } from '@/types/api/cobranzas'
import { choice } from '../lib/address-params'

/** The order of both cobranzas worklists, in the address. They open with what fell due last on top. */
export const COBRANZA_SORT_PARAM = choice<CobranzaSort>('orden', ['recent', 'oldest'], 'recent')

const SORTS: { value: CobranzaSort; label: string }[] = [
  { value: 'recent', label: 'Vencidas hace poco' },
  { value: 'oldest', label: 'Más tiempo vencidas' },
]

/** The order of a cobranzas worklist (Cuotas and Pólizas vencidas share it). */
export function CobranzasSortSelect({
  value,
  onChange,
}: {
  value: CobranzaSort
  onChange: (value: CobranzaSort) => void
}) {
  return (
    <Select
      size="sm"
      className="w-[190px] max-sm:w-full"
      value={value}
      data={SORTS}
      allowDeselect={false}
      onChange={next => next && onChange(next as CobranzaSort)}
      aria-label="Ordenar"
    />
  )
}

/** The header row of both worklists' tables: small, uppercase and dimmed. */
export const COBRANZAS_HEAD_ROW =
  'text-[11px] tracking-wide whitespace-nowrap text-muted-foreground uppercase [&>th]:font-medium'

/** «Mostrando 1–25 de 80» and the previous/next page buttons under a cobranzas worklist. */
export function CobranzasPager({
  page,
  totalPages,
  onPage,
  summary,
}: {
  page: number
  totalPages: number
  onPage: (page: number) => void
  summary: ReactNode
}) {
  return (
    <Group justify="space-between" gap="sm" mt="sm">
      <Text size="xs" c="dimmed">
        {summary}
      </Text>

      {totalPages > 1 && (
        <Group gap="xs">
          <Button
            size="xs"
            variant="default"
            disabled={page <= 1}
            onClick={() => onPage(Math.max(1, page - 1))}
            leftSection={<ChevronLeft className="size-4" />}
          >
            Anterior
          </Button>
          <Text size="xs" c="dimmed">
            Página <span className="font-mono text-ink-3 tabular-nums">{page}</span> de{' '}
            <span className="font-mono tabular-nums">{totalPages}</span>
          </Text>
          <Button
            size="xs"
            variant="default"
            disabled={page >= totalPages}
            onClick={() => onPage(Math.min(totalPages, page + 1))}
            rightSection={<ChevronRight className="size-4" />}
          >
            Siguiente
          </Button>
        </Group>
      )}
    </Group>
  )
}
