'use client'

import { CopyCheck, Plus, Trash2 } from 'lucide-react'
import { ActionIcon, Button, Checkbox, Paper, Text, TextInput } from '@mantine/core'
import { WEEKDAYS, WEEKDAY_LABEL, type WeeklySchedule } from '@/types/api/business-hours'
import { copyDayToOpenDays, sameShiftsOnOpenDays } from '../lib/weekly-schedule'

/** Monday to Sunday, each closed or with one or more shifts. */
export function WeeklyScheduleFields({
  value,
  onChange,
}: {
  value: WeeklySchedule
  onChange: (weekly: WeeklySchedule) => void
}) {
  const setDay = (day: keyof WeeklySchedule, ranges: WeeklySchedule[typeof day]) =>
    onChange({ ...value, [day]: ranges })

  const toggleDay = (day: keyof WeeklySchedule) =>
    setDay(day, value[day].length ? [] : [{ from: '09:00', to: '18:00' }])

  return (
    <div className="flex flex-col gap-2">
      {WEEKDAYS.map(day => {
        const ranges = value[day]
        const open = ranges.length > 0
        return (
          <Paper
            key={day}
            withBorder
            radius="md"
            px="sm"
            py={10}
            className="flex flex-col gap-2 sm:flex-row sm:items-start"
          >
            <Checkbox
              size="sm"
              checked={open}
              onChange={() => toggleDay(day)}
              className="w-36 shrink-0 pt-1.5"
              label={
                <span className="inline-flex items-center gap-2 select-none">
                  <span className="text-[13.5px] font-semibold text-ink">{WEEKDAY_LABEL[day]}</span>
                  <Text span fz={11.5} fw={600} c={open ? 'violet' : 'dimmed'}>
                    {open ? 'Abierto' : 'Cerrado'}
                  </Text>
                </span>
              }
            />

            <div className="flex flex-1 flex-col gap-2">
              {!open && (
                <Text size="sm" c="dimmed" pt={4}>
                  Cerrado. Tocá <span className="font-semibold text-ink">Agregar turno</span> para abrirlo.
                </Text>
              )}
              {ranges.map((r, i) => (
                <div key={i} className="flex items-center gap-2">
                  <TextInput
                    type="time"
                    value={r.from}
                    onChange={e =>
                      setDay(
                        day,
                        ranges.map((x, idx) => (idx === i ? { ...x, from: e.target.value } : x)),
                      )
                    }
                    w={120}
                    classNames={{ input: 'font-mono tabular-nums' }}
                  />
                  <Text size="sm" c="dimmed">
                    a
                  </Text>
                  <TextInput
                    type="time"
                    value={r.to}
                    onChange={e =>
                      setDay(
                        day,
                        ranges.map((x, idx) => (idx === i ? { ...x, to: e.target.value } : x)),
                      )
                    }
                    w={120}
                    classNames={{ input: 'font-mono tabular-nums' }}
                  />
                  <ActionIcon
                    type="button"
                    variant="subtle"
                    color="gray"
                    onClick={() =>
                      setDay(
                        day,
                        ranges.filter((_, idx) => idx !== i),
                      )
                    }
                    aria-label="Quitar turno"
                    title="Quitar turno"
                  >
                    <Trash2 className="size-4" />
                  </ActionIcon>
                </div>
              ))}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <Button
                  type="button"
                  variant="subtle"
                  size="compact-sm"
                  leftSection={<Plus className="size-3.5" />}
                  onClick={() => setDay(day, [...ranges, { from: '09:00', to: '13:00' }])}
                >
                  Agregar turno
                </Button>
                {open && (
                  <Button
                    type="button"
                    variant="subtle"
                    color="gray"
                    size="compact-sm"
                    leftSection={<CopyCheck className="size-3.5" />}
                    onClick={() => onChange(copyDayToOpenDays(value, day))}
                    disabled={sameShiftsOnOpenDays(value, day)}
                    title={`Deja los demás días abiertos con el horario del ${WEEKDAY_LABEL[day].toLowerCase()}; los cerrados siguen cerrados`}
                  >
                    Copiar a los demás días abiertos
                  </Button>
                )}
              </div>
            </div>
          </Paper>
        )
      })}
    </div>
  )
}
