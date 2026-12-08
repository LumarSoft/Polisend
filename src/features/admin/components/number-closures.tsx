'use client'

import { useState, type KeyboardEvent } from 'react'
import { CalendarOff, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ActionIcon, Badge, Button, Paper, Text, TextInput } from '@mantine/core'
import type { Closure } from '@/types/api/business-hours'
import { useNumberClosures } from '../hooks/use-number-assistant'

/** How many closures show before "ver todos": a year of national holidays is a long list. */
const FIRST_SHOWN = 4

function fmtRange(c: Closure): string {
  const f = (d: string) => d.split('-').reverse().join('/')
  return c.startDate === c.endDate ? f(c.startDate) : `${f(c.startDate)} → ${f(c.endDate)}`
}

/** A number's own holidays and closures: closing one branch never closes the others. */
export function NumberClosures({
  numberId,
  closures,
  canEdit,
}: {
  numberId: number
  closures: Closure[]
  canEdit: boolean
}) {
  const { addClosure, removeClosure } = useNumberClosures(numberId)
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [reason, setReason] = useState('')
  const [showAll, setShowAll] = useState(false)
  const shown = showAll ? closures : closures.slice(0, FIRST_SHOWN)
  const hidden = closures.length - shown.length

  const add = () => {
    if (!startDate || !reason.trim()) {
      toast.error('Completá la fecha de inicio y el motivo.')
      return
    }
    const end = endDate || startDate
    if (end < startDate) {
      toast.error('La fecha de fin no puede ser anterior al inicio.')
      return
    }
    addClosure.mutate(
      { startDate, endDate: end, reason: reason.trim() },
      {
        onSuccess: () => {
          setStartDate('')
          setEndDate('')
          setReason('')
          toast.success('Pausa agregada en este número')
        },
        onError: () => toast.error('No se pudo agregar la pausa.'),
      },
    )
  }

  // Enter adds the closure instead of saving the rest of the sheet.
  const addOnEnter = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    add()
  }

  return (
    <div className="flex flex-col gap-3">
      {closures.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {shown.map(c => (
            <Paper
              key={c.id}
              component="li"
              withBorder
              radius="md"
              px="sm"
              py={8}
              className="flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[13px] font-semibold text-ink">
                  <CalendarOff className="size-4 shrink-0 text-ember" />
                  <span className="font-mono tabular-nums">{fmtRange(c)}</span>
                  {c.holiday && (
                    <Badge variant="light" color="gray" size="sm" radius="sm" tt="none">
                      Feriado nacional
                    </Badge>
                  )}
                </div>
                <Text size="xs" c="dimmed" mt={2} truncate>
                  {c.holiday ? c.reason.replace(/^feriado nacional:\s*/i, '') : c.reason}
                </Text>
              </div>
              {canEdit && (
                <ActionIcon
                  type="button"
                  variant="subtle"
                  color="gray"
                  className="shrink-0"
                  onClick={() =>
                    removeClosure.mutate(c.id, {
                      onSuccess: () => toast.success('Este número atiende ese día'),
                      onError: () => toast.error('No se pudo quitar la pausa.'),
                    })
                  }
                  disabled={removeClosure.isPending}
                  aria-label={c.holiday ? 'Atender este feriado' : 'Quitar pausa'}
                  title={c.holiday ? 'Atender este feriado' : 'Quitar pausa'}
                >
                  <Trash2 className="size-4" />
                </ActionIcon>
              )}
            </Paper>
          ))}
          {(hidden > 0 || showAll) && closures.length > FIRST_SHOWN && (
            <li>
              <Button type="button" variant="subtle" size="compact-sm" onClick={() => setShowAll(all => !all)}>
                {showAll ? 'Ver menos' : `Ver ${hidden} más`}
              </Button>
            </li>
          )}
        </ul>
      ) : (
        <Text size="xs" c="dimmed">
          No hay feriados ni pausas próximos en este número.
        </Text>
      )}

      {canEdit && (
        <Paper withBorder radius="md" p="sm" className="grid grid-cols-1 gap-3 border-dashed sm:grid-cols-2">
          <TextInput
            id="closure-start"
            label="Desde"
            type="date"
            value={startDate}
            onChange={e => setStartDate(e.target.value)}
            onKeyDown={addOnEnter}
            classNames={{ input: 'font-mono tabular-nums' }}
          />
          <TextInput
            id="closure-end"
            label={
              <>
                Hasta <span className="font-normal text-muted-foreground">(opcional)</span>
              </>
            }
            type="date"
            value={endDate}
            onChange={e => setEndDate(e.target.value)}
            onKeyDown={addOnEnter}
            classNames={{ input: 'font-mono tabular-nums' }}
          />
          <TextInput
            id="closure-reason"
            label="Motivo"
            type="text"
            maxLength={160}
            placeholder="Ej: Vacaciones de la sucursal"
            value={reason}
            onChange={e => setReason(e.target.value)}
            onKeyDown={addOnEnter}
            className="sm:col-span-2"
          />
          <div className="sm:col-span-2">
            <Button type="button" variant="default" size="xs" onClick={add} loading={addClosure.isPending}>
              Agregar pausa
            </Button>
          </div>
        </Paper>
      )}
    </div>
  )
}
