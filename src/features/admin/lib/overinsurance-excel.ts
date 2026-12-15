import type { CellObject, WorkBook, WorkSheet } from 'xlsx'
import type { OverinsuranceKind, OverinsuranceRow } from '@/types/api/overinsurance'

type Xlsx = typeof import('xlsx')

/** The organization's report, or a whole zone's (extra Principal and Organizador columns). */
export type OverinsuranceExcelMode = { kind: 'organization' } | { kind: 'zone'; zoneName: string }

interface Column {
  header: string
  width: number
  /** The cell of a row (row 0 is the first data row, on the sheet's line 2); null leaves it empty. */
  cell: (row: OverinsuranceRow, line: number) => CellObject | null
  hidden?: boolean
}

export const KIND_LABELS: Record<OverinsuranceKind, string> = { auto: 'Auto', moto: 'Moto', pickup: 'Pick-up' }

const MOVEMENT_LABELS: Record<string, string> = {
  REFACTURACION: 'Refacturación',
  RENOVACION: 'Renovación',
  'POLIZA NUEVA': 'Póliza nueva',
  'ENDOSO AJUSTE COMERC': 'Endoso de ajuste comercial',
  'CAMBIO VEHICULO': 'Cambio de vehículo',
}

/** Triunfo's last movement as the office reads it. */
export function movementLabel(movement: string): string {
  const key = movement.replace(/\s+/g, ' ').trim().toUpperCase()
  if (MOVEMENT_LABELS[key]) return MOVEMENT_LABELS[key]
  return key
    .toLowerCase()
    .replace(/(^|\s)(\p{L})/gu, (_, space: string, letter: string) => space + letter.toUpperCase())
}

/** Months between invoices as the office says it. */
export function billingPeriodLabel(months: number | null): string {
  if (months === null) return ''
  const labels: Record<number, string> = { 1: 'Mensual', 3: 'Trimestral', 6: 'Semestral', 12: 'Anual' }
  return labels[months] ?? `${months} meses`
}

/** «Nombre del grupo (código)», only the name without a code, empty without a group. */
export function organizerLabel(row: Pick<OverinsuranceRow, 'groupName' | 'organizerCode'>): string {
  if (!row.groupName) return ''
  return row.organizerCode ? `${row.groupName} (${row.organizerCode})` : row.groupName
}

const text = (value: string | null | undefined): CellObject | null => (value ? { t: 's', v: value } : null)
const amount = (value: number): CellObject => ({ t: 'n', v: value, z: '#,##0' })

/** YYYY-MM-DD as an Excel date shown dd/mm/aaaa (its text cached, like the formula's value). */
function date(iso: string | null): CellObject | null {
  const match = iso?.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return null
  const [, year, month, day] = match
  const serial = (Date.UTC(Number(year), Number(month) - 1, Number(day)) - Date.UTC(1899, 11, 30)) / 86_400_000
  return { t: 'n', v: serial, z: 'dd/mm/yyyy', w: `${day}/${month}/${year}` }
}

function columnsFor(XLSX: Xlsx, rows: OverinsuranceRow[], mode: OverinsuranceExcelMode): Column[] {
  const zone = mode.kind === 'zone'
  const columns: Column[] = [
    ...(zone
      ? [
          {
            header: 'Principal',
            width: 24,
            cell: (r: OverinsuranceRow) => text(r.principalName),
            hidden: new Set(rows.map(r => r.principalName)).size <= 1,
          },
        ]
      : []),
    {
      header: 'Sucursal',
      width: 18,
      cell: r => text(r.branchName),
      hidden: !rows.some(r => r.branchName),
    },
    { header: 'Código', width: 9, cell: r => text(r.producerCode) },
    { header: 'Productor', width: 26, cell: r => text(r.producerName) },
    ...(zone ? [{ header: 'Organizador', width: 26, cell: (r: OverinsuranceRow) => text(organizerLabel(r)) }] : []),
    { header: 'Asegurado', width: 30, cell: r => text(r.clientName) },
    { header: 'Certificado', width: 12, cell: r => text(r.certificateNumber) },
    { header: 'Artículo', width: 9, cell: r => text(r.article) },
    { header: 'Patente', width: 10, cell: r => text(r.licensePlate) },
    { header: 'Tipo', width: 8, cell: r => text(KIND_LABELS[r.kind]) },
    { header: 'Vehículo', width: 40, cell: r => text(r.vehicle) },
    { header: 'Año', width: 6, cell: r => ({ t: 'n', v: r.year }) },
    { header: 'Cobertura', width: 10, cell: r => text(r.coverage) },
    { header: 'Suma asegurada', width: 15, cell: r => amount(r.sumInsured) },
    { header: 'Valor de referencia', width: 18, cell: r => amount(r.referenceValue) },
    { header: 'Diferencia', width: 11, cell: () => null },
    { header: 'Pólizas del mismo modelo y año', width: 14, cell: r => ({ t: 'n', v: r.groupSize }) },
    { header: 'Último movimiento', width: 24, cell: r => text(movementLabel(r.lastMovement)) },
    { header: 'Refacturación', width: 13, cell: r => text(billingPeriodLabel(r.billingPeriod)) },
    { header: 'Emisión', width: 11, cell: r => date(r.issuedAt) },
    { header: 'Vence', width: 11, cell: r => date(r.validTo) },
  ]
  // The difference as a formula over its own row, with the value cached: phone viewers do not compute formulas and
  // would show the cell empty without it.
  const sumCol = XLSX.utils.encode_col(columns.findIndex(c => c.header === 'Suma asegurada'))
  const refCol = XLSX.utils.encode_col(columns.findIndex(c => c.header === 'Valor de referencia'))
  const difference = columns.find(c => c.header === 'Diferencia') as Column
  difference.cell = (r, line) => ({
    t: 'n',
    v: r.sumInsured / r.referenceValue - 1,
    f: `${sumCol}${line}/${refCol}${line}-1`,
    z: '0%',
  })
  return columns
}

/** The workbook of the report: one sheet «Sobreseguros», titles on the first row with an autofilter. */
export function buildOverinsuranceWorkbook(
  XLSX: Xlsx,
  rows: OverinsuranceRow[],
  mode: OverinsuranceExcelMode,
): WorkBook {
  const columns = columnsFor(XLSX, rows, mode)
  const sheet: WorkSheet = {}
  columns.forEach((column, c) => {
    sheet[XLSX.utils.encode_cell({ r: 0, c })] = { t: 's', v: column.header }
  })
  rows.forEach((row, index) => {
    const r = index + 1
    columns.forEach((column, c) => {
      const cell = column.cell(row, r + 1)
      if (cell) sheet[XLSX.utils.encode_cell({ r, c })] = cell
    })
  })
  const range = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length, c: columns.length - 1 } })
  sheet['!ref'] = range
  sheet['!autofilter'] = { ref: range }
  sheet['!cols'] = columns.map(column => ({ wch: column.width, hidden: column.hidden ?? false }))
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, sheet, 'Sobreseguros')
  return book
}

/** Lowercase, no accents, words joined by dashes. */
function slug(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** sobreseguros-AAAA-MM-DD.xlsx, or sobreseguros-zona-<zona>-AAAA-MM-DD.xlsx; the day in the browser's time zone. */
export function overinsuranceFileName(mode: OverinsuranceExcelMode, now: Date = new Date()): string {
  const day = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')]
  const zone = mode.kind === 'zone' ? `zona-${slug(mode.zoneName) || 'sin-nombre'}-` : ''
  return `sobreseguros-${zone}${day.join('-')}.xlsx`
}

/** Builds the workbook and downloads it. */
export async function downloadOverinsuranceExcel(rows: OverinsuranceRow[], mode: OverinsuranceExcelMode) {
  const XLSX = await import('xlsx')
  XLSX.writeFile(buildOverinsuranceWorkbook(XLSX, rows, mode), overinsuranceFileName(mode), { compression: true })
}
