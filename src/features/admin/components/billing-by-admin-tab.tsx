'use client'

import { useState } from 'react'
import { ChevronDown, ChevronRight, PauseCircle, UserRound } from 'lucide-react'
import { Badge, Group, Paper, Progress, Table, Text, UnstyledButton } from '@mantine/core'
import type { AdminBilling, BillingNumber, PlanOffer } from '@/types/api/billing'
import { useMonthFilter } from '../hooks/use-month-filter'
import { useBillingByAdmin, useBillingOverview } from '../hooks/use-billing'
import { numberLabel } from '../lib/number-label'
import { tokens } from '../lib/tokens'
import { ConsumptionBar, PlanSelect } from './billing-number-parts'
import { HEAD_ROW, int, MonthPicker, thisMonth, TokensHint } from './billing-ui'
import { Crossfade, listState } from './crossfade'
import { PanelState } from './panel-ui'

const SHOWN_CODES = 6

/** The tokens used and included by a list of numbers. */
function totalsOf(numbers: BillingNumber[]): { used: number; included: number } {
  return numbers.reduce(
    (sum, row) => ({ used: sum.used + row.messagesUsed, included: sum.included + row.includedMessages }),
    { used: 0, included: 0 },
  )
}

function NumbersTable({ numbers, plans }: { numbers: BillingNumber[]; plans: PlanOffer[] | null }) {
  if (numbers.length === 0) {
    return (
      <Text size="sm" c="dimmed" px="md" py="sm">
        Ningún número se factura a sus códigos.
      </Text>
    )
  }
  return (
    <Table.ScrollContainer minWidth={680}>
      <Table fz={13} verticalSpacing={8} horizontalSpacing="xs" highlightOnHover>
        <Table.Thead className="bg-secondary/40">
          <Table.Tr className={HEAD_ROW}>
            <Table.Th pl="md">Número</Table.Th>
            <Table.Th>Plan del mes</Table.Th>
            <Table.Th>Tokens usados</Table.Th>
            {plans && <Table.Th pr="md">Plan asignado</Table.Th>}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {numbers.map(row => (
            <Table.Tr key={row.id} className="align-top">
              <Table.Td pl="md">
                <Group gap={6}>
                  <Text size="sm" className="font-mono tabular-nums">
                    {numberLabel(row)}
                  </Text>
                  {!row.isActive && (
                    <Badge variant="light" color="gray" size="sm" radius="sm">
                      inactivo
                    </Badge>
                  )}
                  {row.limit?.paused && (
                    <Badge
                      variant="light"
                      color="yellow"
                      size="sm"
                      radius="sm"
                      leftSection={<PauseCircle className="size-3" />}
                    >
                      asistente en pausa
                    </Badge>
                  )}
                </Group>
                <Text size="xs" c="dimmed">
                  {row.responsibleCode
                    ? `Productor ${row.responsibleCode.code}${row.responsibleCode.holderName ? ` · ${row.responsibleCode.holderName}` : ''}`
                    : 'Sin productor responsable'}
                </Text>
              </Table.Td>
              <Table.Td c="dimmed">
                {row.plan.trial ? `Prueba · ${tokens(row.plan.includedMessages)}` : row.plan.name}
              </Table.Td>
              <Table.Td miw={200}>
                <ConsumptionBar row={row} />
              </Table.Td>
              {plans && (
                <Table.Td pr="md">
                  <PlanSelect row={row} plans={plans} showLabel={false} />
                </Table.Td>
              )}
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  )
}

interface BlockProps {
  title: string
  subtitle?: string | null
  codes?: AdminBilling['codes']
  numbers: BillingNumber[]
  plans: PlanOffer[] | null
}

/** One Admin (or «Sin administrador») with its numbers, open by default. */
function AdminBlock({ title, subtitle, codes, numbers, plans }: BlockProps) {
  const [open, setOpen] = useState(true)
  const Chevron = open ? ChevronDown : ChevronRight
  const { used, included } = totalsOf(numbers)
  const percent = included > 0 ? Math.min(100, Math.round((used / included) * 100)) : 0
  const extraCodes = (codes?.length ?? 0) - SHOWN_CODES

  return (
    <Paper withBorder radius="md" className="overflow-hidden">
      <UnstyledButton
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 text-left transition-colors hover:bg-secondary/40"
      >
        <span className="flex min-w-0 items-start gap-2">
          <Chevron className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0">
            <Text component="span" fz={14} fw={600} className="flex items-center gap-1.5">
              <UserRound className="size-4 text-ember-2" />
              {title}
            </Text>
            {subtitle && (
              <Text component="span" size="xs" c="dimmed" truncate className="block">
                {subtitle}
              </Text>
            )}
            {codes && codes.length > 0 && (
              <span className="mt-1.5 flex flex-wrap gap-1">
                {codes.slice(0, SHOWN_CODES).map(code => (
                  <Badge
                    component="span"
                    key={code.id}
                    title={code.name ?? undefined}
                    variant="default"
                    size="sm"
                    radius="sm"
                    tt="none"
                    fw={500}
                    className="font-mono tabular-nums"
                  >
                    {code.code}
                  </Badge>
                ))}
                {extraCodes > 0 && (
                  <Text component="span" size="xs" c="dimmed" px={4} className="font-mono tabular-nums">
                    +{extraCodes}
                  </Text>
                )}
              </span>
            )}
          </span>
        </span>
        <span className="w-full max-w-[240px] sm:w-56">
          <Progress value={percent} color={percent >= 80 ? 'yellow' : 'violet'} size="sm" radius="xl" />
          <Text component="span" size="xs" c="dimmed" mt={4} className="block">
            <Text span inherit fw={600} c="var(--mantine-color-text)" className="font-mono tabular-nums">
              {int(used)}
            </Text>{' '}
            de <span className="font-mono tabular-nums">{tokens(included)}</span> ·{' '}
            <span className="font-mono tabular-nums">
              {numbers.length === 1 ? '1 número' : `${int(numbers.length)} números`}
            </span>
          </Text>
        </span>
      </UnstyledButton>
      {open && (
        <div className="border-t border-line-2">
          <NumbersTable numbers={numbers} plans={plans} />
        </div>
      )}
    </Paper>
  )
}

/**
 * Facturación › Por administrador (SuperAdmin, and an Owner inside a principal): each Admin of the principal with the
 * numbers billed to its codes, their tokens against the plan's and, in the running month, the plan selector. A number
 * whose code several Admins share shows under each of them; the numbers no Admin has close the list.
 */
export function BillingByAdminTab() {
  const [period, setPeriod] = useMonthFilter()
  const { data, isLoading, isError } = useBillingByAdmin(period)
  // The catalog to choose from (the same for every number), only for the running month.
  const running = period === thisMonth()
  const { data: overview } = useBillingOverview(thisMonth(), running)
  const plans = running && overview ? overview.plans : null

  return (
    <>
      <Group justify="space-between" align="flex-end" gap="md" mb="md">
        <MonthPicker id="by-admin-period" value={period} onChange={setPeriod} />
        <TokensHint />
      </Group>
      <Text size="sm" c="dimmed" maw={680} mb="md">
        Cada Admin con los números que se facturan a sus códigos. Si varios Admin comparten un código, el número aparece
        debajo de cada uno. {running ? 'El plan de cada número se cambia acá mismo.' : ''}
      </Text>

      <Crossfade swapKey={listState({ isLoading, isError })}>
        {isError && (
          <PanelState kind="error" title="No se pudo cargar el consumo por administrador." className="mb-4" />
        )}
        {isLoading && <PanelState kind="loading" skeleton="rows" />}
        {data && data.admins.length === 0 && data.unassigned.length === 0 && (
          <PanelState kind="empty" title="No hay números de WhatsApp en este principal." />
        )}
        {data && (
          <div className="flex flex-col gap-3">
            {data.admins.map(admin => (
              <AdminBlock
                key={admin.userId}
                title={admin.name || admin.email}
                subtitle={admin.name ? admin.email : null}
                codes={admin.codes}
                numbers={admin.numbers}
                plans={plans}
              />
            ))}
            {data.unassigned.length > 0 && (
              <AdminBlock
                title="Sin administrador"
                subtitle="Ningún Admin tiene el código responsable de estos números."
                numbers={data.unassigned}
                plans={plans}
              />
            )}
          </div>
        )}
      </Crossfade>
    </>
  )
}
