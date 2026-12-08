'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button, Group, Text } from '@mantine/core'
import { cn } from '@/lib/utils'

interface ListPaginationProps {
  page: number
  pageSize: number
  total: number
  totalPages: number
  /** What is being counted: [singular, plural], e.g. ['mejora', 'mejoras']. */
  noun: [string, string]
  onPageChange: (page: number) => void
  disabled?: boolean
  className?: string
}

/** "Mostrando 1–10 de 29" plus Anterior / Siguiente, as in the Siniestros and Asegurados lists. */
export function ListPagination({
  page,
  pageSize,
  total,
  totalPages,
  noun,
  onPageChange,
  disabled,
  className,
}: ListPaginationProps) {
  if (total === 0) return null
  const rangeStart = (page - 1) * pageSize + 1
  const rangeEnd = Math.min(page * pageSize, total)

  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-3', className)}>
      <Text size="xs" c="dimmed">
        Mostrando{' '}
        <span className="font-mono font-medium text-ink-3 tabular-nums">
          {rangeStart}–{rangeEnd}
        </span>{' '}
        de <span className="font-mono font-medium text-ink-3 tabular-nums">{total}</span>{' '}
        {total === 1 ? noun[0] : noun[1]}
      </Text>

      {totalPages > 1 && (
        <Group gap="xs" wrap="nowrap">
          <Button
            type="button"
            size="compact-sm"
            variant="default"
            disabled={disabled || page <= 1}
            onClick={() => onPageChange(Math.max(1, page - 1))}
            leftSection={<ChevronLeft className="size-4" />}
          >
            Anterior
          </Button>
          <Text size="xs" c="dimmed">
            Página <span className="font-mono font-medium text-ink-3 tabular-nums">{page}</span> de{' '}
            <span className="font-mono tabular-nums">{totalPages}</span>
          </Text>
          <Button
            type="button"
            size="compact-sm"
            variant="default"
            disabled={disabled || page >= totalPages}
            onClick={() => onPageChange(Math.min(totalPages, page + 1))}
            rightSection={<ChevronRight className="size-4" />}
          >
            Siguiente
          </Button>
        </Group>
      )}
    </div>
  )
}
