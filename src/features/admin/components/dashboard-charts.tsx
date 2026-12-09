'use client'

import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Group, Paper, Progress, SimpleGrid, Stack, Text } from '@mantine/core'
import { formatCurrency } from '@/features/admin/lib/asegurados-ui'
import type { DashboardData, RenewalPoint } from '@/types/api/dashboard'

// Brand-aligned, semantically intuitive palette: green = healthy, amber = warning, red = problem.
const COLORS = {
  ember: 'var(--color-ember)',
  emerald: '#10b981',
  amber: '#f5c060',
  red: '#ef4444',
  sky: '#3b82f6',
  slate: '#94a3b8',
} as const

interface Slice {
  name: string
  value: number
  color: string
}

interface TooltipEntry {
  name?: string
  value?: number | string
  color?: string
  payload?: { color?: string }
}

interface ChartTooltipProps {
  active?: boolean
  payload?: TooltipEntry[]
  label?: string
  suffix?: string
}

function ChartTooltip({ active, payload, label, suffix }: ChartTooltipProps) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border border-line-2 bg-popover px-3 py-2 text-[12px] text-popover-foreground shadow-md">
      {label ? <div className="mb-1 font-medium text-ink">{label}</div> : null}
      {payload.map((entry, i) => (
        <div key={i} className="flex items-center gap-2">
          <span
            className="inline-block size-2.5 rounded-full"
            style={{ background: entry.color ?? entry.payload?.color ?? COLORS.ember }}
          />
          <span className="text-muted-foreground">{entry.name}</span>
          <span className="ml-auto font-medium text-ink">
            {entry.value}
            {suffix ?? ''}
          </span>
        </div>
      ))}
    </div>
  )
}

function RenovacionesTooltip({
  active,
  payload,
  amounts = true,
}: {
  active?: boolean
  payload?: { payload: RenewalPoint }[]
  amounts?: boolean
}) {
  if (!active || !payload?.length) return null
  const point = payload[0].payload
  return (
    <div className="rounded-lg border border-line-2 bg-popover px-3 py-2 text-[12px] text-popover-foreground shadow-md">
      <div className="mb-1 font-medium text-ink">{point.label}</div>
      <div className="flex items-center gap-3">
        <span className="text-muted-foreground">Pólizas</span>
        <span className="ml-auto font-medium text-ink">{point.total}</span>
      </div>
      {amounts && (
        <div className="flex items-center gap-3">
          <span className="text-muted-foreground">Prima</span>
          <span className="ml-auto font-medium text-ink">{formatCurrency(point.premium)}</span>
        </div>
      )}
    </div>
  )
}

function ChartCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <Paper withBorder radius="md" p="md">
      <Text fz={14} fw={600}>
        {title}
      </Text>
      {subtitle ? (
        <Text size="xs" c="dimmed" mt={2}>
          {subtitle}
        </Text>
      ) : null}
      <div className="mt-4">{children}</div>
    </Paper>
  )
}

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="flex h-[200px] items-center justify-center text-center text-[13px] text-muted-foreground">
      {message}
    </div>
  )
}

function Breakdown({ data, unit, empty }: { data: Slice[]; unit: string; empty: string }) {
  const total = data.reduce((sum, s) => sum + s.value, 0)
  if (total === 0) return <EmptyChart message={empty} />

  return (
    <div>
      <Group gap={8} align="baseline">
        <Text ff="monospace" fz={28} fw={600} lh={1} className="tabular-nums">
          {total.toLocaleString('es-AR')}
        </Text>
        <Text size="sm" c="dimmed">
          {unit} en total
        </Text>
      </Group>

      <Progress.Root size={8} radius="xl" mt="md">
        {data.map(slice =>
          slice.value > 0 ? (
            <Progress.Section key={slice.name} value={(slice.value / total) * 100} color={slice.color} />
          ) : null,
        )}
      </Progress.Root>

      <Stack gap={0} mt="md" className="divide-y divide-line-2">
        {data.map(slice => {
          const pct = Math.round((slice.value / total) * 100)
          return (
            <Group key={slice.name} gap={10} py={7} wrap="nowrap" className="text-[13px]">
              <span className="inline-block size-2 rounded-full" style={{ background: slice.color }} />
              <Text size="sm" c="dimmed">
                {slice.name}
              </Text>
              <Text size="sm" c="dimmed" ff="monospace" ml="auto" className="tabular-nums">
                {pct}%
              </Text>
              <Text size="sm" fw={500} ff="monospace" w={48} ta="right" className="tabular-nums">
                {slice.value.toLocaleString('es-AR')}
              </Text>
            </Group>
          )
        })}
      </Stack>
    </div>
  )
}

function Bars({ data, empty }: { data: Slice[]; empty: string }) {
  const total = data.reduce((sum, s) => sum + s.value, 0)
  if (total === 0) return <EmptyChart message={empty} />

  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <XAxis
          dataKey="name"
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }}
        />
        <YAxis
          allowDecimals={false}
          tickLine={false}
          axisLine={false}
          // As wide as its numbers: a fixed width cut three-digit counts («150» read «50»).
          width="auto"
          tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }}
        />
        <Tooltip cursor={{ fill: 'var(--color-ember-soft)' }} content={<ChartTooltip />} />
        <Bar dataKey="value" name="Cantidad" radius={[3, 3, 0, 0]} maxBarSize={48}>
          {data.map(slice => (
            <Cell key={slice.name} fill={slice.color} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

/** `amounts: false` (the Owner's Inicio): counts only, no premium. */
export function DashboardCharts({ data, amounts = true }: { data: DashboardData; amounts?: boolean }) {
  const cartera: Slice[] = [
    { name: 'Vigentes', value: data.portfolio.inForce, color: COLORS.emerald },
    { name: 'Por vencer', value: data.portfolio.expiringSoon, color: COLORS.amber },
    { name: 'Vencidas', value: data.portfolio.expired, color: COLORS.red },
  ]
  const estado: Slice[] = [
    { name: 'Nuevas', value: data.requestsByStatus.new, color: COLORS.ember },
    { name: 'Contactadas', value: data.requestsByStatus.contacted, color: COLORS.sky },
    { name: 'Cerradas', value: data.requestsByStatus.closed, color: COLORS.slate },
  ]
  const cobranzas: Slice[] = [
    { name: 'Pendientes', value: data.collections.pending, color: COLORS.amber },
    { name: 'Vencidas', value: data.collections.overdue, color: COLORS.red },
    { name: 'Rechazadas', value: data.collections.rejected, color: COLORS.slate },
  ]
  const siniestros: Slice[] = [
    { name: 'Pendiente', value: data.claimsByStatus.pending, color: COLORS.red },
    { name: 'En proceso', value: data.claimsByStatus.inProgress, color: COLORS.sky },
    { name: 'Resuelto', value: data.claimsByStatus.resolved, color: COLORS.emerald },
  ]

  const { premiumAtRisk, timeline } = data.renewals
  const renovacionesEmpty = timeline.every(p => p.total === 0)

  return (
    <Stack gap="md" mt="md">
      <ChartCard
        title="Próximas renovaciones"
        subtitle={
          amounts
            ? `Pólizas que vencen · próximos 6 meses · prima en riesgo ${formatCurrency(premiumAtRisk)}`
            : 'Pólizas que vencen · próximos 6 meses'
        }
      >
        {renovacionesEmpty ? (
          <EmptyChart message="No hay pólizas por vencer en los próximos 6 meses." />
        ) : (
          <>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={timeline} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }}
                />
                <YAxis
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                  width="auto"
                  tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }}
                />
                <Tooltip
                  cursor={{ fill: 'var(--color-ember-soft)' }}
                  content={<RenovacionesTooltip amounts={amounts} />}
                />
                <Bar dataKey="total" name="Pólizas" radius={[3, 3, 0, 0]} maxBarSize={56}>
                  {timeline.map((point, i) => (
                    // The current month is the most urgent renewal window — flag it red.
                    <Cell key={point.month} fill={i === 0 ? COLORS.red : COLORS.ember} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            <div className="mt-3 flex items-center gap-4 text-[12px] text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="inline-block size-2.5 rounded-full" style={{ background: COLORS.red }} />
                Este mes (urgente)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block size-2.5 rounded-full" style={{ background: COLORS.ember }} />
                Próximos meses
              </span>
            </div>
          </>
        )}
      </ChartCard>

      <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="md">
        <ChartCard title="Cartera de clientes" subtitle="Estado de las pólizas vigentes">
          <Breakdown data={cartera} unit="pólizas" empty="Aún no hay pólizas cargadas." />
        </ChartCard>
        <ChartCard title="Solicitudes por estado" subtitle="Seguimiento comercial">
          <Breakdown data={estado} unit="solicitudes" empty="Aún no hay solicitudes." />
        </ChartCard>
        <ChartCard title="Cobranzas" subtitle="Cuotas impagas por estado">
          <Bars data={cobranzas} empty="No hay cuotas impagas." />
        </ChartCard>
        <ChartCard title="Siniestros" subtitle="Distribución por estado">
          <Bars data={siniestros} empty="No hay siniestros registrados." />
        </ChartCard>
      </SimpleGrid>
    </Stack>
  )
}
