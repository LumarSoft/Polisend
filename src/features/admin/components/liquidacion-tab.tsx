'use client'

import { useState } from 'react'
import {
  ChevronDown,
  ChevronRight,
  Coins,
  Download,
  Landmark,
  Lock,
  Printer,
  Receipt,
  Settings2,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { toast } from 'sonner'
import { Alert, Badge, Button, Group, Paper, Skeleton, Table, Text } from '@mantine/core'
import { ApiError } from '@/lib/api-client'
import { saveBlob } from '@/lib/download'
import type { SettlementAmounts, SettlementMonth, SettlementOrganization } from '@/types/api/billing'
import { useMonthFilter } from '../hooks/use-month-filter'
import { useRole } from '../hooks/use-role'
import { isSettlementNotConfigured, useCloseMonth, useSettlement } from '../hooks/use-settlement'
import { monthLabel, settledTokensOf, settlementCsv, shareLabel } from '../lib/settlement-format'
import { HEAD_ROW, int, MonthPicker, NUM, thisMonth, usd } from './billing-ui'
import { SettlementPrint } from './liquidacion-print'
import { SettlementSeriesCard } from './liquidacion-series'
import { PanelState, StatStrip, type Stat } from './panel-ui'
import { PrintFrame } from './print-frame'

const longDay = (iso: string) => new Date(iso).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' })

/** A KPI's amount, red when it is negative. */
function signedValue(n: number, text: string) {
  return (
    <Text span inherit c={n < 0 ? 'red' : undefined}>
      {text}
    </Text>
  )
}

function MoneyCells({ amounts }: { amounts: SettlementAmounts }) {
  const signed = (n: number) => (n < 0 ? 'red' : 'dimmed')
  return (
    <>
      <Table.Td ta="right" c="dimmed" className={`hidden sm:table-cell ${NUM}`}>
        {int(settledTokensOf(amounts))}
      </Table.Td>
      <Table.Td ta="right" fw={600} className={NUM}>
        {usd(amounts.billedUsd)}
      </Table.Td>
      <Table.Td ta="right" c="dimmed" className={`hidden sm:table-cell ${NUM}`}>
        {usd(amounts.serviceCostUsd)}
      </Table.Td>
      <Table.Td ta="right" c={signed(amounts.remainderUsd)} className={NUM}>
        {usd(amounts.remainderUsd)}
      </Table.Td>
      <Table.Td ta="right" c={signed(amounts.ownerShareUsd)} className={`hidden lg:table-cell ${NUM}`}>
        {usd(amounts.ownerShareUsd)}
      </Table.Td>
      <Table.Td ta="right" pr="md" c={signed(amounts.partnerShareUsd)} className={`hidden lg:table-cell ${NUM}`}>
        {usd(amounts.partnerShareUsd)}
      </Table.Td>
    </>
  )
}

function OrganizationRows({ org }: { org: SettlementOrganization }) {
  const [open, setOpen] = useState(false)
  const Chevron = open ? ChevronDown : ChevronRight
  return (
    <>
      <Table.Tr className="cursor-pointer" onClick={() => setOpen(!open)}>
        <Table.Td pl="sm" fw={500}>
          <span className="flex items-center gap-1.5">
            <Chevron className="size-4 shrink-0 text-muted-foreground" />
            {org.name}
            {!org.isActive && (
              <Badge variant="light" color="gray" size="sm" radius="sm">
                Inactiva
              </Badge>
            )}
          </span>
        </Table.Td>
        <Table.Td ta="right" c="dimmed" className={`hidden sm:table-cell ${NUM}`}>
          {int(org.numbers.length)}
        </Table.Td>
        <MoneyCells amounts={org.totals} />
      </Table.Tr>
      {open &&
        org.numbers.map(n => (
          <Table.Tr key={n.id} className="bg-secondary/30">
            <Table.Td className="pl-10">
              <span className="font-mono whitespace-nowrap tabular-nums">{n.number}</span>
              <Text size="xs" c="dimmed">
                {n.trial ? 'Prueba' : `${n.plan.name} · ${usd(n.plan.priceUsd)}`}
                {n.firstMonth && ' · primer mes'}
                {n.templateMessages > 0 &&
                  ` · ${int(n.templateMessages)} ${n.templateMessages === 1 ? 'plantilla' : 'plantillas'}`}
              </Text>
            </Table.Td>
            <Table.Td ta="right" fz={12} c="dimmed" className={`hidden sm:table-cell ${NUM}`}>
              {n.responsibleCode ? n.responsibleCode.code : '—'}
            </Table.Td>
            <MoneyCells amounts={n} />
          </Table.Tr>
        ))}
    </>
  )
}

/** Whether the month's figures are frozen, live, or a past month still computed with today's plans. */
function MonthStatus({ month }: { month: SettlementMonth }) {
  const { isDeveloper } = useRole()
  const close = useCloseMonth()
  if (month.live)
    return (
      <Text size="xs" c="dimmed">
        Mes en curso: se calcula en vivo con el plan de cada número y se cierra solo el 1 del mes que viene.
      </Text>
    )
  if (month.closed)
    return (
      <Text size="xs" c="dimmed" className="flex items-center gap-1.5">
        <Lock className="size-3.5 shrink-0" />
        {month.backfilled
          ? `Cerrado el ${longDay(month.closedAt ?? '')}, después de terminar el mes: se calculó con los planes de ese día.`
          : `Cerrado el ${longDay(month.closedAt ?? '')}: las cifras quedaron fijas.`}
      </Text>
    )
  return (
    <Alert variant="light" color="yellow" radius="md" p="sm">
      <Group justify="space-between" gap="sm">
        <Text size="xs">
          Este mes todavía no está cerrado: se calcula con el plan que hoy tiene cada número. Al cerrarlo, las cifras
          quedan fijas.
        </Text>
        {/* Closing is Lumarsoft's; its partner reads the month as it is. */}
        {isDeveloper && (
          <Button
            size="xs"
            variant="default"
            loading={close.isPending}
            leftSection={<Lock className="size-3.5" />}
            onClick={() =>
              close.mutate(month.period, {
                onSuccess: () => toast.success('Mes cerrado'),
                onError: error =>
                  toast.error(
                    error instanceof ApiError && error.status < 500 ? error.message : 'No se pudo cerrar el mes',
                  ),
              })
            }
          >
            Cerrar mes
          </Button>
        )}
      </Group>
    </Alert>
  )
}

/** "Liquidación" (Developer and its partner): how each month's margin splits between Lumarsoft and its commercial partner (Nico). */
export function LiquidacionTab() {
  const [period, setPeriod] = useMonthFilter()
  const { data, isLoading, isError, error } = useSettlement(period, period === thisMonth())
  const [printing, setPrinting] = useState(false)
  const totals = data?.totals
  const ownerShare = data ? 1 - data.terms.partnerShare : 0

  if (isSettlementNotConfigured(error))
    return (
      <PanelState
        kind="empty"
        icon={Settings2}
        title="La liquidación no está configurada en el servidor."
        hint="Faltan el costo Lumarsoft por token y la parte de Nico en la configuración de la API. Mientras tanto, los meses se siguen cerrando y la liquidación se calcula cuando se carguen."
      />
    )

  const exportCsv = () => {
    if (!data) return
    saveBlob(new Blob([settlementCsv(data)], { type: 'text/csv;charset=utf-8' }), `liquidacion-${data.period}.csv`)
  }

  const stats: Stat[] =
    totals && data
      ? [
          {
            key: 'billed',
            label: 'Facturado',
            value: usd(totals.billedUsd),
            hint: `${int(totals.numbers)} ${totals.numbers === 1 ? 'número' : 'números'}${totals.trialNumbers > 0 ? ` · ${int(totals.trialNumbers)} en prueba` : ''}`,
            icon: Receipt,
          },
          {
            key: 'cost',
            label: 'Costo Lumarsoft',
            value: usd(totals.serviceCostUsd),
            hint: `${int(settledTokensOf(totals))} tokens consumidos`,
            icon: Coins,
            color: 'gray',
          },
          {
            key: 'margin',
            label: 'Margen de ganancia',
            value: signedValue(totals.remainderUsd, usd(totals.remainderUsd)),
            hint: 'Facturado menos el costo Lumarsoft',
            icon: TrendingUp,
            color: 'green',
          },
          {
            key: 'owner',
            label: 'Margen Lumarsoft',
            value: signedValue(totals.ownerShareUsd, usd(totals.ownerShareUsd)),
            hint: `${shareLabel(ownerShare)} del margen de ganancia`,
            icon: Landmark,
            color: 'blue',
          },
          {
            key: 'partner',
            label: 'Margen Nico',
            value: signedValue(totals.partnerShareUsd, usd(totals.partnerShareUsd)),
            hint: `${shareLabel(data.terms.partnerShare)} del margen de ganancia`,
            icon: Landmark,
            color: 'teal',
          },
          {
            key: 'total',
            label: 'Total Lumarsoft',
            value: (
              <Text span inherit c="green">
                {usd(totals.ownerTotalUsd)}
              </Text>
            ),
            hint: 'Costo Lumarsoft más su margen',
            icon: Wallet,
            color: 'green',
          },
        ]
      : []

  return (
    <>
      <Group justify="space-between" align="flex-end" gap="md" mb="sm">
        <MonthPicker id="settlement-period" value={period} onChange={setPeriod} />
        <Group gap="xs">
          <Button
            size="xs"
            variant="default"
            onClick={exportCsv}
            disabled={!data}
            leftSection={<Download className="size-3.5" />}
          >
            Exportar CSV
          </Button>
          <Button
            size="xs"
            variant="default"
            onClick={() => setPrinting(true)}
            disabled={!data}
            leftSection={<Printer className="size-3.5" />}
          >
            Imprimir
          </Button>
        </Group>
      </Group>

      <div className="mb-4 flex flex-col gap-2">
        {data && <MonthStatus month={data} />}
        {data && (
          <Text size="xs" c="dimmed" maw={768}>
            Por cada número: el costo Lumarsoft es {usd(data.terms.costPerMessageUsd)} por token (1 por mensaje, 2 por
            mensaje de campaña); el margen de ganancia, lo facturado menos ese costo, se reparte{' '}
            {shareLabel(ownerShare)} para Lumarsoft y {shareLabel(data.terms.partnerShare)} para Nico. Un número en
            prueba no factura, así que su costo sale del reparto.
          </Text>
        )}
      </div>
      {isError && <PanelState kind="error" title="No se pudo cargar la liquidación." className="mb-4" />}

      {isLoading || !totals || !data ? (
        <Skeleton h={104} radius="md" mb="md" />
      ) : (
        <StatStrip stats={stats} className="mb-4" />
      )}

      <Paper withBorder radius="md" className="overflow-hidden">
        <Table fz={13} verticalSpacing={8} horizontalSpacing="xs" highlightOnHover>
          <Table.Thead className="bg-secondary/40">
            <Table.Tr className={HEAD_ROW}>
              <Table.Th pl="md">Organización</Table.Th>
              <Table.Th ta="right" className="hidden sm:table-cell">
                Números
              </Table.Th>
              <Table.Th ta="right" className="hidden sm:table-cell">
                Tokens
              </Table.Th>
              <Table.Th ta="right">Facturado</Table.Th>
              <Table.Th ta="right" className="hidden sm:table-cell">
                Costo Lumarsoft
              </Table.Th>
              <Table.Th ta="right">Margen de ganancia</Table.Th>
              <Table.Th ta="right" className="hidden lg:table-cell">
                Margen Lumarsoft
              </Table.Th>
              <Table.Th ta="right" pr="md" className="hidden lg:table-cell">
                Margen Nico
              </Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {isLoading && (
              <Table.Tr>
                <Table.Td colSpan={8} pl="md">
                  <Skeleton h={16} />
                </Table.Td>
              </Table.Tr>
            )}
            {data?.organizations.length === 0 && (
              <Table.Tr>
                <Table.Td colSpan={8} ta="center" py="xl" c="dimmed">
                  Ningún número facturó ni consumió tokens en {monthLabel(data.period)}.
                </Table.Td>
              </Table.Tr>
            )}
            {data?.organizations.map(org => (
              <OrganizationRows key={org.id} org={org} />
            ))}
          </Table.Tbody>
        </Table>
      </Paper>

      <SettlementSeriesCard />

      {printing && data && (
        <PrintFrame flow onDone={() => setPrinting(false)}>
          <SettlementPrint month={data} />
        </PrintFrame>
      )}
    </>
  )
}
