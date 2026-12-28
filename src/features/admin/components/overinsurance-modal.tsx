'use client'

import { useState } from 'react'
import { Download, ShieldAlert } from 'lucide-react'
import { Badge, Button, Group, Paper, Table, Text } from '@mantine/core'
import { toast } from 'sonner'
import type { OverinsuranceRow } from '@/types/api/overinsurance'
import { useIsPhone } from '../hooks/use-is-phone'
import { useOverinsurance, useZoneOverinsurance } from '../hooks/use-overinsurance'
import { apiErrorMessage } from '../lib/api-error-message'
import { downloadOverinsuranceExcel, KIND_LABELS, type OverinsuranceExcelMode } from '../lib/overinsurance-excel'
import { FoldLabel, PanelState } from './panel-ui'
import { Modal } from './panel-modal'

/** The organization the user acts in (the insured opens its file), or a whole zone of the Owner. */
export type OverinsuranceModalProps = {
  opened: boolean
  onClose: () => void
} & ({ zoneId?: undefined; onOpenClient: (clientId: number) => void } | { zoneId: number; zoneName: string })

const money = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 })
const count = new Intl.NumberFormat('es-AR')
const percent = (value: number) => `${Math.round(value * 100)} %`

function DifferenceBadge({ value }: { value: number }) {
  return (
    <Badge variant="light" size="sm" radius="sm" tt="none" color={value > 0.5 ? 'red' : 'yellow'}>
      <span className="font-mono tabular-nums">+{percent(value)}</span>
    </Badge>
  )
}

function producerLabel(row: OverinsuranceRow): string {
  return [row.producerCode, row.producerName].filter(Boolean).join(' · ') || '—'
}

/**
 * «Sobreseguros»: policies of cars, motorcycles and pick-ups insured far above the value of their model and year,
 * with their Excel. Loads only while open.
 */
export function OverinsuranceModal(props: OverinsuranceModalProps) {
  const { opened, onClose } = props
  const zone = props.zoneId !== undefined ? { id: props.zoneId, name: props.zoneName } : null
  const organizationQuery = useOverinsurance(opened && !zone)
  const zoneQuery = useZoneOverinsurance(zone?.id ?? null, opened && zone !== null)
  const { data, isLoading, isError, error, refetch } = zone ? zoneQuery : organizationQuery
  const [downloading, setDownloading] = useState(false)
  const phone = useIsPhone()

  const rows = data?.rows ?? []
  const threshold = percent(data?.threshold ?? 0.25)
  const showPrincipal = zone !== null && new Set(rows.map(r => r.principalName)).size > 1
  const mode: OverinsuranceExcelMode = zone ? { kind: 'zone', zoneName: zone.name } : { kind: 'organization' }

  const download = async () => {
    setDownloading(true)
    try {
      await downloadOverinsuranceExcel(rows, mode)
    } catch {
      toast.error('No se pudo armar el Excel. Intentá de nuevo.')
    } finally {
      setDownloading(false)
    }
  }

  const openClient = (clientId: number) => {
    if (props.zoneId !== undefined) return
    onClose()
    props.onOpenClient(clientId)
  }

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      // Wide enough for every column without a horizontal scroll (Mantine caps it at the viewport). The panel's
      // root font is 15px, so a size in px renders 1/16 narrower: these leave room for the longest names.
      size={showPrincipal ? 1440 : zone ? 1280 : 1160}
      centered
      fullScreen={phone}
      closeButtonProps={{ iconSize: 20, className: 'touch:size-[44px]!' }}
      title={<Text fw={600}>{zone ? `Sobreseguros de la zona ${zone.name}` : 'Sobreseguros'}</Text>}
    >
      <Text size="sm" c="dimmed">
        Pólizas de autos, motos y pick-ups con la suma asegurada más de {threshold} arriba del valor de su modelo y año.
        El valor de referencia es la mediana de las pólizas vigentes del mismo modelo y año.
      </Text>

      {isLoading && (
        <PanelState kind="loading" skeleton="rows" caption title="Comparando las pólizas…" className="mt-4" />
      )}

      {isError && (
        <PanelState
          kind="error"
          title={apiErrorMessage(error, 'No se pudo armar el listado. Intentá de nuevo.')}
          onRetry={() => refetch()}
          className="mt-4"
        />
      )}

      {data && (
        <>
          <Group justify="space-between" align="center" gap="sm" mt="md" mb="sm">
            <Text size="sm">
              {zone ? `En la zona ${zone.name} se compararon ` : 'Se compararon '}
              <span className="font-mono tabular-nums">{count.format(data.compared)}</span> pólizas:{' '}
              <span className="font-mono font-medium tabular-nums">{count.format(rows.length)}</span>{' '}
              {rows.length === 1 ? 'tiene' : 'tienen'} la suma más de {threshold} arriba.
            </Text>
            <Button
              data-help="sobreseguros-descargar"
              size="xs"
              variant="default"
              leftSection={<Download className="size-3.5" />}
              onClick={download}
              loading={downloading}
              disabled={rows.length === 0}
            >
              Descargar Excel
            </Button>
          </Group>

          {rows.length === 0 ? (
            <PanelState
              kind="empty"
              icon={ShieldAlert}
              title={`No hay pólizas con la suma más de ${threshold} arriba del valor de su modelo.`}
            />
          ) : (
            <Paper withBorder radius="md" className="overflow-hidden">
              {/* On a phone the whole dialog scrolls, not a list inside it. */}
              <Table.ScrollContainer
                minWidth={zone ? 1000 : 820}
                mah={phone ? undefined : '60vh'}
                className="table-fold"
              >
                <Table fz={13} verticalSpacing={8} horizontalSpacing="xs" highlightOnHover stickyHeader>
                  <Table.Thead className="bg-secondary/40">
                    <Table.Tr className="text-[11px] tracking-wide whitespace-nowrap text-muted-foreground uppercase [&>th]:font-medium">
                      {showPrincipal && <Table.Th pl="md">Principal</Table.Th>}
                      {zone && <Table.Th pl={showPrincipal ? undefined : 'md'}>Productor</Table.Th>}
                      <Table.Th pl={zone ? undefined : 'md'}>Asegurado</Table.Th>
                      <Table.Th>Vehículo</Table.Th>
                      <Table.Th>Patente</Table.Th>
                      <Table.Th>Cobertura</Table.Th>
                      <Table.Th ta="right">Suma asegurada</Table.Th>
                      <Table.Th ta="right">Valor de referencia</Table.Th>
                      <Table.Th ta="right" pr="md">
                        Diferencia
                      </Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {rows.map(row => (
                      <Table.Tr key={row.policyId}>
                        {showPrincipal && (
                          <Table.Td pl="md" className="fold:order-4 fold:col-span-2">
                            <Text size="sm" truncate maw={180} className="fold:max-w-none!">
                              <FoldLabel>Principal </FoldLabel>
                              {row.principalName}
                            </Text>
                          </Table.Td>
                        )}
                        {zone && (
                          <Table.Td pl={showPrincipal ? undefined : 'md'} className="fold:order-4 fold:col-span-2">
                            <Text size="sm" truncate maw={170} className="fold:max-w-none!">
                              <FoldLabel>Productor </FoldLabel>
                              {producerLabel(row)}
                            </Text>
                          </Table.Td>
                        )}
                        <Table.Td pl={zone ? undefined : 'md'}>
                          {zone ? (
                            <Text size="sm" truncate maw={180} className="fold:max-w-none!">
                              {row.clientName}
                            </Text>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openClient(row.clientId)}
                              className="max-w-56 truncate text-left font-medium text-ember-2 hover:underline fold:max-w-none fold:whitespace-normal touch:-my-2 touch:py-2"
                            >
                              {row.clientName}
                            </button>
                          )}
                          <Text size="xs" c="dimmed">
                            Cert. <span className="font-mono tabular-nums">{row.certificateNumber}</span>
                          </Text>
                        </Table.Td>
                        <Table.Td className="fold:order-2">
                          <Text size="sm" truncate maw={zone ? 200 : 260} className="fold:max-w-none!">
                            {row.vehicle || '—'}
                          </Text>
                          <Text size="xs" c="dimmed">
                            {KIND_LABELS[row.kind]} · <span className="font-mono tabular-nums">{row.year}</span>
                            {row.coverage && <span className="hidden fold:inline"> · {row.coverage}</span>}
                          </Text>
                        </Table.Td>
                        <Table.Td className="font-mono whitespace-nowrap fold:order-2 fold:self-start fold:text-right">
                          {row.licensePlate ?? '—'}
                        </Table.Td>
                        <Table.Td className="fold:hidden">{row.coverage ?? '—'}</Table.Td>
                        <Table.Td
                          ta="right"
                          className="font-mono whitespace-nowrap tabular-nums fold:order-3 fold:text-left!"
                        >
                          <FoldLabel block>Suma asegurada</FoldLabel>
                          {money.format(row.sumInsured)}
                        </Table.Td>
                        <Table.Td ta="right" className="font-mono whitespace-nowrap tabular-nums fold:order-3">
                          <FoldLabel block>Referencia ({count.format(row.groupSize)} pólizas)</FoldLabel>
                          {money.format(row.referenceValue)}
                          <Text size="xs" c="dimmed" className="fold:hidden">
                            {count.format(row.groupSize)} pólizas
                          </Text>
                        </Table.Td>
                        <Table.Td ta="right" pr="md">
                          <DifferenceBadge value={row.difference} />
                        </Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </Table.ScrollContainer>
            </Paper>
          )}
        </>
      )}
    </Modal>
  )
}
