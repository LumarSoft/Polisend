'use client'

import { Select, type ComboboxData, type ComboboxItem, type ComboboxItemGroup } from '@mantine/core'
import { cn } from '@/lib/utils'
import { useOwnProducerCodes } from '../hooks/use-own-producer-codes'
import { useProducerCodes } from '../hooks/use-producer-codes'
import { usePhoneNumbers } from '../hooks/use-phone-numbers'
import { useRole } from '../hooks/use-role'
import { numberLabel } from '../lib/number-label'

/** The "no filter" option (the native select's empty value). */
const ALL = 'all'

/** A section filter value: either a producer code OR a phone number (never both). */
export interface ScopeFilterValue {
  producerCodeId?: number
  phoneNumberId?: number
  /** An Owner's group of a principal shown as its groups (a zone's organizer or independent productor). */
  codeGroupId?: number
}

interface ScopeFilterProps {
  value: ScopeFilterValue
  onChange: (value: ScopeFilterValue) => void
  className?: string
  /** Text of the "no filter" option. */
  allLabel?: string
  /** Only the numbers (an Owner chooses the productor in the cascading filter). */
  numbersOnly?: boolean
  /** On a phone it takes the width that is left. Off where it sits among other controls (the Whatsapp header). */
  fill?: boolean
}

/**
 * Combined "ver todo o filtrar" combobox for the SuperAdmin sections. One select
 * with two groups — Números/Sucursales and Productores — plus "Todos". A number
 * reads with its branch ("+54 9 341 275-7294 · 27 de Febrero"), or with its
 * responsible code while it has no branch name. Choosing a
 * número filters by the codes that number serves (and, in the inbox, by that exact
 * number); choosing a productor filters by that single code. A plain admin
 * (already restricted to their own codes by the API) gets a select of those
 * codes when they have more than one, so a branch with several productores
 * can work one at a time; with a single code there is nothing to choose.
 */
export function ScopeFilter({
  value,
  onChange,
  className,
  allLabel = 'Todos',
  numbersOnly = false,
  fill = true,
}: ScopeFilterProps) {
  const { canManageOrg } = useRole()
  const { data: codes } = useProducerCodes(canManageOrg && !numbersOnly)
  const { data: numbers } = usePhoneNumbers(canManageOrg)
  const ownCodes = useOwnProducerCodes()

  if (!canManageOrg) {
    if (ownCodes.length < 2) return null
    return (
      <ScopeSelect
        value={value.producerCodeId != null ? String(value.producerCodeId) : ALL}
        data={[
          { value: ALL, label: allLabel },
          ...ownCodes.map(c => ({
            value: String(c.id),
            label: `${c.code}${c.holderName ? ` · ${c.holderName}` : ''}`,
          })),
        ]}
        onChange={raw => onChange(raw !== ALL ? { producerCodeId: Number(raw) } : {})}
        className={className}
        fill={fill}
        label="Filtrar por productor"
      />
    )
  }

  if (numbersOnly && !numbers?.length) return null

  const selected =
    value.producerCodeId != null && !numbersOnly
      ? `c:${value.producerCodeId}`
      : value.phoneNumberId != null
        ? `p:${value.phoneNumberId}`
        : ALL

  const handle = (raw: string) => {
    if (raw === ALL) return onChange({})
    const [kind, idStr] = raw.split(':')
    const id = Number(idStr)
    onChange(kind === 'c' ? { producerCodeId: id } : { phoneNumberId: id })
  }

  const data: Array<ComboboxItem | ComboboxItemGroup<ComboboxItem>> = [{ value: ALL, label: allLabel }]
  if (numbers && numbers.length > 0) {
    data.push({
      group: 'Números / Sucursales',
      items: numbers.map(n => ({
        value: `p:${n.id}`,
        label: `${numberLabel(n)}${!n.branchName && n.responsibleCode ? ` · ${n.responsibleCode.code}` : ''}`,
      })),
    })
  }
  if (!numbersOnly && codes && codes.length > 0) {
    data.push({
      group: 'Productores',
      items: codes.map(c => ({
        value: `c:${c.id}`,
        label: `${c.code}${c.holderName ? ` · ${c.holderName}` : ''}${c.isMaster ? ' (master)' : ''}`,
      })),
    })
  }

  return (
    <ScopeSelect
      value={selected}
      data={data}
      onChange={handle}
      className={className}
      fill={fill}
      label={numbersOnly ? 'Filtrar por número' : 'Filtrar por número o productor'}
    />
  )
}

/**
 * The select itself. The caller's `className` styles the field, as it styled the native select it replaces (its
 * height, width, the Whatsapp pill of the inbox).
 */
function ScopeSelect({
  value,
  data,
  onChange,
  className,
  fill,
  label,
}: {
  value: string
  data: ComboboxData
  onChange: (value: string) => void
  className?: string
  fill: boolean
  label: string
}) {
  return (
    <Select
      size="sm"
      searchable
      value={value}
      data={data}
      allowDeselect={false}
      onChange={next => next !== null && onChange(next)}
      nothingFoundMessage="Sin resultados"
      aria-label={label}
      classNames={{
        root: cn(fill && 'max-sm:min-w-[210px] max-sm:grow'),
        // Wide enough for a number and its branch; a longer one ends in «…» instead of being cut.
        input: cn('w-72 text-ellipsis', fill && 'max-sm:w-full', className),
        dropdown: 'min-w-60',
      }}
    />
  )
}
