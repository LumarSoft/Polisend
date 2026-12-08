'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Button, Paper, Text } from '@mantine/core'
import { WEEKDAY_LABEL, type WeeklySchedule } from '@/types/api/business-hours'
import { useBusinessHours } from '../hooks/use-business-hours'
import { useBusinessHoursActions } from '../hooks/use-business-hours-actions'
import { firstInvalidDay } from '../lib/weekly-schedule'
import { SuperAdminOnlyNote } from './super-admin-only-note'
import { WeeklyScheduleFields } from './weekly-schedule-fields'
import { PanelState } from './panel-ui'

function ScheduleEditor({ initial, canEdit }: { initial: WeeklySchedule; canEdit: boolean }) {
  const { updateSchedule } = useBusinessHoursActions()
  const [weekly, setWeekly] = useState<WeeklySchedule>(initial)

  const dirty = JSON.stringify(weekly) !== JSON.stringify(initial)

  const save = () => {
    const invalid = firstInvalidDay(weekly)
    if (invalid) {
      toast.error(`Revisá ${WEEKDAY_LABEL[invalid]}: el inicio debe ser anterior al fin.`)
      return
    }
    updateSchedule.mutate(weekly, {
      onSuccess: () => toast.success('Horarios actualizados'),
      onError: () => toast.error('No se pudo guardar. Revisá que no haya rangos superpuestos.'),
    })
  }

  return (
    <Paper data-help="horarios-form" withBorder radius="md" p="md" className="max-w-2xl">
      <Text component="h2" fz={14} fw={600}>
        Horarios de atención
      </Text>
      <Text fz={13} c="dimmed" mt={4}>
        Definí el horario de lunes a domingo. Se muestra igual en el bot de WhatsApp y en la web, y el bot lo usa para
        saber si está abierto. Podés cargar dos turnos en un mismo día. Es el de toda la organización: un número puede
        tener el suyo desde Números → Asistente, donde también están sus feriados y pausas (cada número tiene los
        suyos).
      </Text>
      <fieldset disabled={!canEdit} className="mt-4">
        <WeeklyScheduleFields value={weekly} onChange={setWeekly} />
      </fieldset>
      <div className="mt-4">
        {canEdit ? (
          <Button type="button" size="sm" onClick={save} disabled={!dirty} loading={updateSchedule.isPending}>
            Guardar horarios
          </Button>
        ) : (
          <SuperAdminOnlyNote />
        )}
      </div>
    </Paper>
  )
}

export function BusinessHoursSection({ canEdit }: { canEdit: boolean }) {
  const { data, isLoading, isError } = useBusinessHours()

  if (isLoading) return <PanelState kind="loading" title="Cargando horarios…" className="max-w-2xl" />

  if (isError || !data) {
    return <PanelState kind="error" title="No se pudieron cargar los horarios." className="max-w-2xl" />
  }

  return <ScheduleEditor key={JSON.stringify(data.weekly)} initial={data.weekly} canEdit={canEdit} />
}
