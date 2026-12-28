'use client'

import { useState } from 'react'
import dynamic from 'next/dynamic'
import { Lock } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Group, Paper, Skeleton, Table, Text } from '@mantine/core'
import { ApiError } from '@/lib/api-client'
import type { SettlementSeriesMonth } from '@/types/api/billing'
import { useRole } from '../hooks/use-role'
import { useCloseMonth, useSettlementSeries } from '../hooks/use-settlement'
import { capitalized, monthLabel } from '../lib/settlement-format'
import { HEAD_ROW, int, NUM, usd } from './billing-ui'
import { PanelState } from './panel-ui'

// Recharts is heavy and below the fold — load it lazily.
const SettlementChart = dynamic(() => import('./settlement-chart').then(m => m.SettlementChart), {
  ssr: false,
  loading: () => <Skeleton h={260} radius="md" />,
})

/** A past month with activity that nobody closed yet (before the monthly close existed, or the API was down). */
const isPending = (m: SettlementSeriesMonth) => !m.closed && !m.live && (m.billedUsd !== 0 || m.activeNumbers > 0)

function money(n: number) {
  return (
    <Text span inherit c={n < 0 ? 'red' : undefined}>
      {usd(n)}
    </Text>
  )
}

/** The last twelve months: the chart of how each one split, and the table with the numbers that came and went. */
export function SettlementSeriesCard() {
  const { data, isLoading, isError } = useSettlementSeries()
  const close = useCloseMonth()
  // Its partner reads the months; closing them is Lumarsoft's.
  const { isDeveloper } = useRole()
  const [closingAll, setClosingAll] = useState(false)
  const months = data?.months ?? []
  const pending = months.filter(isPending)

  const closePending = async () => {
    setClosingAll(true)
    let closed = 0
    try {
      for (const month of pending) {
        await close.mutateAsync(month.period)
        closed++
      }
      toast.success(closed === 1 ? 'Se cerró 1 mes' : `Se cerraron ${closed} meses`)
    } catch (error) {
      toast.error(error instanceof ApiError && error.status < 500 ? error.message : 'No se pudieron cerrar los meses')
    } finally {
      setClosingAll(false)
    }
  }

  return (
    <section className="mt-8">
      <Group justify="space-between" align="flex-end" gap="sm" mb="md">
        <div>
          <Text component="h2" fz={14} fw={600}>
            Últimos 12 meses
          </Text>
          <Text size="sm" c="dimmed" mt={4} maw={680}>
            Cómo se repartió lo facturado cada mes. Activos: números en servicio ese mes; nuevos: su primer mes; bajas:
            estaban en servicio el mes anterior y ese mes no.
          </Text>
        </div>
        {isDeveloper && pending.length > 0 && (
          <Button size="xs" onClick={closePending} loading={closingAll} leftSection={<Lock className="size-3.5" />}>
            Cerrar {pending.length === 1 ? 'el mes pendiente' : `los ${pending.length} meses pendientes`}
          </Button>
        )}
      </Group>

      {isError && <PanelState kind="error" title="No se pudo cargar la serie." className="mb-4" />}

      <Paper withBorder radius="md" p="md" mb="md">
        {isLoading || !data ? <Skeleton h={260} radius="md" /> : <SettlementChart months={months} />}
      </Paper>

      <Paper withBorder radius="md" className="overflow-hidden">
        <Table fz={13} verticalSpacing={8} horizontalSpacing="xs" highlightOnHover>
          <Table.Thead className="bg-secondary/40">
            <Table.Tr className={HEAD_ROW}>
              <Table.Th pl="md">Mes</Table.Th>
              <Table.Th ta="right">Facturado</Table.Th>
              <Table.Th ta="right" className="hidden sm:table-cell">
                Costo Lumarsoft
              </Table.Th>
              <Table.Th ta="right" className="hidden sm:table-cell">
                Margen de ganancia
              </Table.Th>
              <Table.Th ta="right" className="hidden xl:table-cell">
                Margen Lumarsoft
              </Table.Th>
              <Table.Th ta="right" className="hidden xl:table-cell">
                Margen Nico
              </Table.Th>
              <Table.Th ta="right" className="whitespace-normal">
                Total Lumarsoft
              </Table.Th>
              <Table.Th ta="right" className="hidden md:table-cell">
                Activos
              </Table.Th>
              <Table.Th ta="right" className="hidden md:table-cell">
                Nuevos
              </Table.Th>
              <Table.Th ta="right" pr="md" className="hidden md:table-cell">
                Bajas
              </Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {isLoading && (
              <Table.Tr>
                <Table.Td colSpan={10} pl="md">
                  <Skeleton h={16} />
                </Table.Td>
              </Table.Tr>
            )}
            {[...months].reverse().map(m => (
              <Table.Tr key={m.period}>
                <Table.Td pl="md">
                  {capitalized(monthLabel(m.period))}
                  <Text size="xs" c="dimmed">
                    {m.live ? 'en curso' : m.closed ? (m.backfilled ? 'cerrado después' : 'cerrado') : 'sin cerrar'}
                  </Text>
                </Table.Td>
                <Table.Td ta="right" fw={600} className={NUM}>
                  {usd(m.billedUsd)}
                </Table.Td>
                <Table.Td ta="right" c="dimmed" className={`hidden sm:table-cell ${NUM}`}>
                  {usd(m.serviceCostUsd)}
                </Table.Td>
                <Table.Td ta="right" c="dimmed" className={`hidden sm:table-cell ${NUM}`}>
                  {money(m.remainderUsd)}
                </Table.Td>
                <Table.Td ta="right" c="dimmed" className={`hidden xl:table-cell ${NUM}`}>
                  {money(m.ownerShareUsd)}
                </Table.Td>
                <Table.Td ta="right" c="dimmed" className={`hidden xl:table-cell ${NUM}`}>
                  {money(m.partnerShareUsd)}
                </Table.Td>
                <Table.Td ta="right" fw={600} className={NUM}>
                  {usd(m.ownerTotalUsd)}
                </Table.Td>
                <Table.Td ta="right" c="dimmed" className={`hidden md:table-cell ${NUM}`}>
                  {int(m.activeNumbers)}
                </Table.Td>
                <Table.Td ta="right" c="dimmed" className={`hidden md:table-cell ${NUM}`}>
                  {int(m.newNumbers)}
                </Table.Td>
                <Table.Td ta="right" c="dimmed" pr="md" className={`hidden md:table-cell ${NUM}`}>
                  {int(m.stoppedNumbers)}
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Paper>
    </section>
  )
}
