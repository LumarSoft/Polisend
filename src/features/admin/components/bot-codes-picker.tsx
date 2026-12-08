'use client'

import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { Button, Checkbox, Paper, Text, TextInput } from '@mantine/core'
import { cn } from '@/lib/utils'
import type { AdminPhoneNumber } from '@/types/api/phone-numbers'
import type { ProducerCodeOption } from '@/types/api/users'

/** From this many codes the list gets a search box. */
const SEARCH_FROM = 8

/**
 * The codes a number's bot answers for (Lucas, 19/11/2026: "es distinto ver la información en el panel que responder
 * por todos"). A client of a code left out who writes to this number is not found in its cartera; what the panel shows
 * does not depend on it. The responsible code is always answered: it comes checked and fixed.
 */
export function BotCodesPicker({
  codes,
  value,
  onChange,
  responsibleId,
}: {
  codes: ProducerCodeOption[]
  /** The checked codes (the responsible one may or may not be among them). */
  value: number[]
  onChange: (ids: number[]) => void
  responsibleId?: number
}) {
  const [query, setQuery] = useState('')
  // Inactive codes only while still checked, so they can be unchecked.
  const options = useMemo(() => codes.filter(c => c.isActive || value.includes(c.id)), [codes, value])
  const term = query.trim().toLowerCase()
  const shown = term
    ? options.filter(c => c.code.toLowerCase().includes(term) || (c.holderName ?? '').toLowerCase().includes(term))
    : options
  const checked = new Set(value)
  if (responsibleId != null) checked.add(responsibleId)
  const answered = options.filter(c => checked.has(c.id)).length

  const toggle = (id: number) => onChange(value.includes(id) ? value.filter(x => x !== id) : [...value, id])
  const setShown = (on: boolean) => {
    const ids = new Set(shown.map(c => c.id))
    onChange(on ? [...new Set([...value, ...ids])] : value.filter(id => !ids.has(id)))
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Text size="xs" c="dimmed">
          {answered === options.length && options.length > 0
            ? `Todos los códigos (${options.length})`
            : `${answered} de ${options.length} códigos`}
        </Text>
        <div className="flex gap-1">
          <Button type="button" variant="subtle" size="compact-xs" onClick={() => setShown(true)}>
            {term ? 'Marcar los que se ven' : 'Marcar todos'}
          </Button>
          <Button type="button" variant="subtle" color="gray" size="compact-xs" onClick={() => setShown(false)}>
            {term ? 'Desmarcar los que se ven' : 'Ninguno'}
          </Button>
        </div>
      </div>
      {options.length >= SEARCH_FROM && (
        <TextInput
          size="xs"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Buscar por código o productor"
          aria-label="Buscar código"
          leftSection={<Search className="size-3.5" />}
        />
      )}
      <Paper withBorder radius="md" p={6} className="max-h-56 overflow-y-auto">
        {shown.length === 0 && (
          <Text size="sm" c="dimmed" px={6} py={6}>
            Ningún código coincide.
          </Text>
        )}
        {shown.map(c => {
          const fixed = c.id === responsibleId
          return (
            <Checkbox
              key={c.id}
              size="xs"
              checked={checked.has(c.id)}
              disabled={fixed}
              onChange={() => toggle(c.id)}
              className={cn('rounded-sm px-1.5 py-1.5', !fixed && 'hover:bg-secondary')}
              label={
                <span className="text-[13px] text-ink">
                  <span className="font-mono font-medium tabular-nums">{c.code}</span>
                  {c.holderName ? <span className="text-muted-foreground"> · {c.holderName}</span> : null}
                  {fixed && <span className="text-muted-foreground"> · responsable</span>}
                </span>
              }
            />
          )
        })}
      </Paper>
    </div>
  )
}

/**
 * Which codes a number's bot answers for, as the API resolves it: its responsible code plus the ones it also serves;
 * with neither, every code. `null` = every code.
 */
export function botCodeIds(number: Pick<AdminPhoneNumber, 'responsibleCode' | 'servedCodes'>): number[] | null {
  const ids = new Set(number.servedCodes.map(c => c.id))
  if (number.responsibleCode) ids.add(number.responsibleCode.id)
  return ids.size ? [...ids] : null
}

/** "Todos los códigos" or "N códigos" for a number's bot; every active code counts as all. */
export function botCodesLabel(ids: number[] | null, codes: ProducerCodeOption[] | undefined): string {
  if (ids === null) return 'todos los códigos'
  const active = codes?.filter(c => c.isActive) ?? []
  if (active.length > 0 && active.every(c => ids.includes(c.id))) return 'todos los códigos'
  return ids.length === 1 ? '1 código' : `${ids.length} códigos`
}
