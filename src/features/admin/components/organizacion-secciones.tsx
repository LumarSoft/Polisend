'use client'

import { MessageSquare, Phone, Receipt, Smartphone } from 'lucide-react'
import { Badge, Button, Group, Paper, Table, Text } from '@mantine/core'
import type { OrganizationBilling, OrganizationCode, OrganizationNumber } from '@/types/api/organizations'
import { numberLabel } from '../lib/number-label'
import { MetaPortfolioLine } from './meta-portfolio-line'
import { StatStrip, type Stat } from './panel-ui'

// ── helpers ────────────────────────────────────────────────

const usd = (n: number) => `USD ${n.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`
const int = (n: number) => n.toLocaleString('es-AR')

function fecha(iso: string | null) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

/** The header row of the compact tables. */
const HEAD_ROW = 'text-[11px] tracking-wide whitespace-nowrap text-muted-foreground uppercase [&>th]:font-medium'
const NUM = 'font-mono whitespace-nowrap tabular-nums'

// ── resumen de facturación ─────────────────────────────────

/**
 * Month-to-date summary for the whole organization: what it is billed and the tokens its numbers used. What Meta and
 * OpenAI really cost is not shown (decision of 17/11): the Tablero has the cost Lumarsoft and the margins.
 */
export function BillingSummary({ billing, numbers }: { billing: OrganizationBilling; numbers: OrganizationNumber[] }) {
  const used = numbers.reduce((sum, n) => sum + n.usage.messages, 0)
  const stats: Stat[] = [
    { key: 'numbers', label: 'Números activos', value: int(billing.activeNumbers), icon: Smartphone },
    {
      key: 'billed',
      label: 'Facturado del mes',
      value: usd(billing.billedUsd),
      hint: 'Los planes de tokens de sus números',
      icon: Receipt,
      color: 'green',
    },
    {
      key: 'tokens',
      label: 'Tokens usados',
      value: int(used),
      hint: '1 por mensaje · 2 por mensaje de campaña',
      icon: MessageSquare,
      color: 'blue',
    },
  ]

  return (
    <section className="flex flex-col gap-2">
      <Text component="h3" fz={14} fw={600}>
        Facturación · {billing.period}
      </Text>
      <StatStrip stats={stats} />
    </section>
  )
}

// ── números ────────────────────────────────────────────────

export function NumbersSection({ numbers }: { numbers: OrganizationNumber[] }) {
  return (
    <section className="flex flex-col gap-2">
      <Text component="h3" fz={14} fw={600}>
        Números de WhatsApp (<span className="font-mono tabular-nums">{numbers.length}</span>)
      </Text>
      <Paper withBorder radius="md" className="overflow-hidden">
        <Table.ScrollContainer minWidth={640}>
          <Table fz={13} verticalSpacing={8} highlightOnHover>
            <Table.Thead className="bg-secondary/40">
              <Table.Tr className={HEAD_ROW}>
                <Table.Th pl="md">Número</Table.Th>
                <Table.Th>Código</Table.Th>
                <Table.Th ta="right">Tokens · plan</Table.Th>
                <Table.Th ta="right" pr="md">
                  Facturado
                </Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {numbers.map(n => (
                <Table.Tr key={n.id} className="align-top">
                  <Table.Td pl="md">
                    <Group gap={6} wrap="wrap">
                      <Phone className="size-3.5 text-muted-foreground" />
                      <Text size="sm" fw={500}>
                        {numberLabel(n)}
                      </Text>
                      {!n.isActive && (
                        <Badge variant="light" color="red" size="sm" radius="sm">
                          inactivo
                        </Badge>
                      )}
                      {n.budget.exceededAt && (
                        <Badge variant="light" color="red" size="sm" radius="sm">
                          sin LLM
                        </Badge>
                      )}
                    </Group>
                    <MetaPortfolioLine portfolio={n.portfolio} />
                    <Text size="xs" c="dimmed" className="font-mono tabular-nums">
                      {n.phoneNumberId}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    {n.responsibleCode ? (
                      <span className="font-mono tabular-nums">
                        {n.responsibleCode.code}
                        {n.servedCodes.length > 1 && (
                          <span className="text-muted-foreground"> +{n.servedCodes.length - 1}</span>
                        )}
                      </span>
                    ) : (
                      <Text size="xs" c="dimmed" component="span">
                        sin asignar
                      </Text>
                    )}
                  </Table.Td>
                  <Table.Td ta="right">
                    <Text size="xs" c="dimmed">
                      <span className="font-mono tabular-nums">
                        {int(n.usage.messages)} de {int(n.usage.plan.includedMessages)}
                      </span>{' '}
                      · <span className="text-foreground">{n.usage.plan.name}</span> (
                      <span className="font-mono tabular-nums">{usd(n.usage.plan.priceUsd)}</span>)
                      {n.usage.upgraded && ' · subió'}
                    </Text>
                  </Table.Td>
                  <Table.Td ta="right" pr="md" fw={500} className={NUM}>
                    {usd(n.usage.billedUsd)}
                  </Table.Td>
                </Table.Tr>
              ))}
              {numbers.length === 0 && (
                <Table.Tr>
                  <Table.Td colSpan={4} ta="center" py="lg" c="dimmed">
                    Sin números registrados.
                  </Table.Td>
                </Table.Tr>
              )}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </Paper>
    </section>
  )
}

// ── códigos de productor ───────────────────────────────────

export function CodesTable({
  codes,
  onToggle,
  toggling,
}: {
  codes: OrganizationCode[]
  onToggle: (codeId: number, isActive: boolean) => void
  toggling: boolean
}) {
  const totals = codes.reduce(
    (a, c) => ({
      clients: a.clients + c.clients,
      policies: a.policies + c.policies,
      claims: a.claims + c.claims,
    }),
    { clients: 0, policies: 0, claims: 0 },
  )

  return (
    <Paper withBorder radius="md" className="overflow-hidden">
      <Table.ScrollContainer minWidth={680}>
        <Table fz={13} verticalSpacing={8} highlightOnHover>
          <Table.Thead className="bg-secondary/40">
            <Table.Tr className={HEAD_ROW}>
              <Table.Th pl="md">Código</Table.Th>
              <Table.Th ta="right">Clientes</Table.Th>
              <Table.Th ta="right">Pólizas</Table.Th>
              <Table.Th ta="right">Siniestros</Table.Th>
              <Table.Th>Última sync</Table.Th>
              <Table.Th pr="md" />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {codes.map(c => (
              <Table.Tr key={c.id}>
                <Table.Td pl="md">
                  <Group gap={6} wrap="wrap">
                    <Text size="sm" fw={500} className="font-mono tabular-nums">
                      {c.code}
                    </Text>
                    {c.isMaster && (
                      <Badge variant="light" color="gray" size="sm" radius="sm">
                        master
                      </Badge>
                    )}
                    {!c.isActive && (
                      <Badge variant="light" color="red" size="sm" radius="sm">
                        inactivo
                      </Badge>
                    )}
                  </Group>
                  {c.holderName && (
                    <Text size="xs" c="dimmed">
                      {c.holderName}
                    </Text>
                  )}
                </Table.Td>
                <Table.Td ta="right" c="dimmed" className={NUM}>
                  {int(c.clients)}
                </Table.Td>
                <Table.Td ta="right" c="dimmed" className={NUM}>
                  {int(c.policies)}
                </Table.Td>
                <Table.Td ta="right" c="dimmed" className={NUM}>
                  {int(c.claims)}
                </Table.Td>
                <Table.Td className={NUM}>
                  {c.lastCarteraSyncAt ? (
                    <Text size="xs" c="dimmed" component="span" className={NUM}>
                      {fecha(c.lastCarteraSyncAt)}
                    </Text>
                  ) : (
                    <Text size="xs" c="yellow" component="span">
                      nunca
                    </Text>
                  )}
                </Table.Td>
                <Table.Td ta="right" pr="md">
                  <Button
                    variant="subtle"
                    color="gray"
                    size="compact-xs"
                    disabled={toggling}
                    onClick={() => onToggle(c.id, !c.isActive)}
                  >
                    {c.isActive ? 'Desactivar' : 'Activar'}
                  </Button>
                </Table.Td>
              </Table.Tr>
            ))}
            {codes.length === 0 && (
              <Table.Tr>
                <Table.Td colSpan={6} ta="center" py="lg" c="dimmed">
                  Sin códigos.
                </Table.Td>
              </Table.Tr>
            )}
            {codes.length > 0 && (
              <Table.Tr className="bg-secondary/40">
                <Table.Td pl="md" fw={500}>
                  Total
                </Table.Td>
                <Table.Td ta="right" fw={500} className={NUM}>
                  {int(totals.clients)}
                </Table.Td>
                <Table.Td ta="right" fw={500} className={NUM}>
                  {int(totals.policies)}
                </Table.Td>
                <Table.Td ta="right" fw={500} className={NUM}>
                  {int(totals.claims)}
                </Table.Td>
                <Table.Td colSpan={2} />
              </Table.Tr>
            )}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    </Paper>
  )
}
