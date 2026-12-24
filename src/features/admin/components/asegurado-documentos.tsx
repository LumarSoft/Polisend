'use client'

import { useState, type ReactNode } from 'react'
import { Building2, CreditCard, Download, FileText, Shield } from 'lucide-react'
import { Button, Divider, Group, Paper, SegmentedControl, Stack } from '@mantine/core'
import type { AdminClientDetail, AdminPolizaDetail } from '@/types/api/clients'
import { usePanelTheme } from '../context/panel-theme-context'
import { usePanelBrand } from '../hooks/use-panel-brand'
import { OrgMark } from './org-mark'
import { formatCalendarDay, formatCurrency, policyName, polizaStatus, RiskIcon } from '../lib/asegurados-ui'
import { PolizaStatusBadge } from './poliza-status-badge'
import { TriunfoDocumentosCard } from './asegurado-triunfo-documentos'
import { PrintFrame } from './print-frame'
import { PanelState } from './panel-ui'

type DocFormat = 'triunfo' | 'credencial' | 'certificado'

// ─── Tarjeta credencial ─────────────────────────────────────────────────────────

function TarjetaCredencial({ poliza, client }: { poliza: AdminPolizaDetail; client: AdminClientDetail }) {
  const status = polizaStatus(poliza)
  const { palette } = usePanelTheme()
  const brand = usePanelBrand()

  const statusPill =
    status.estado === 'vigente'
      ? 'bg-emerald-500/20 text-emerald-400'
      : status.estado === 'expiring'
        ? 'bg-amber/20 text-amber'
        : 'bg-destructive/20 text-red-400'

  return (
    // Always a dark card: it takes the dark version of the palette, whatever the mode.
    <div
      data-palette={palette}
      className="dark relative overflow-hidden rounded-2xl bg-gradient-to-br from-dark-3 via-dark-2 to-dark shadow-xl ring-1 ring-white/5"
    >
      {/* Noise grain */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0 opacity-[0.06]"
        style={{
          backgroundImage: `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")`,
        }}
      />
      {/* Glow orbs */}
      <div aria-hidden className="absolute -right-16 -top-12 z-0 size-52 rounded-full bg-ember/8 blur-3xl" />
      <div aria-hidden className="absolute -bottom-20 -left-8 z-0 size-44 rounded-full bg-ember/5 blur-2xl" />
      {/* Gold top edge */}
      <div
        aria-hidden
        className="absolute left-0 right-0 top-0 z-10 h-[2px] bg-gradient-to-r from-transparent via-ember to-transparent opacity-70"
      />

      <div className="relative z-10 flex flex-col gap-5 p-6">
        {/* Top: company + the organization's mark */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-ember/25 bg-ember/10 text-ember">
              <Shield className="size-4" />
            </div>
            <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-on-dark-muted">
              {poliza.company.charAt(0).toUpperCase() + poliza.company.slice(1)} Seguros
            </span>
          </div>
          <OrgMark brand={brand} size={36} className="rounded-lg shadow-sm" />
        </div>

        {/* Client name */}
        <div>
          <div className="font-display text-[19px] font-bold uppercase leading-tight tracking-[0.02em] text-on-dark">
            {client.firstName} {client.lastName}
          </div>
          <div className="mt-1.5 text-[12px] text-on-dark-muted">DNI {client.dni}</div>
        </div>

        {/* Ramo + plate */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-ember">
            <RiskIcon type={poliza.riskType} className="size-4" />
            <span className="text-[11px] font-bold uppercase tracking-[0.14em]">{policyName(poliza)}</span>
          </div>
          {poliza.vehicle?.licensePlate && (
            <div className="rounded-lg border border-ember/30 bg-ember/10 px-3 py-1 font-mono text-[13px] font-bold tracking-widest text-ember">
              {poliza.vehicle.licensePlate}
            </div>
          )}
        </div>

        {/* Footer: certificado / estado / vigencia */}
        <div className="space-y-3 border-t border-ember/15 pt-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <div className="text-[9px] font-semibold uppercase tracking-[0.16em] text-on-dark-muted/70">
                Certificado
              </div>
              <div className="mt-1 font-mono text-[13px] font-semibold text-on-dark">
                {poliza.certificateNumber}
                {poliza.endorsementNumber > 0 && (
                  <span className="ml-1.5 text-on-dark-muted">· Supl. {poliza.endorsementNumber}</span>
                )}
              </div>
            </div>
            <div
              className={`inline-flex shrink-0 rounded-full px-2.5 py-1 text-[9.5px] font-bold uppercase tracking-[0.1em] ${statusPill}`}
            >
              {status.label}
            </div>
          </div>
          <div>
            <div className="text-[9px] font-semibold uppercase tracking-[0.16em] text-on-dark-muted/70">Vigencia</div>
            <div className="mt-1 text-[12px] text-on-dark">
              {formatCalendarDay(poliza.validFrom)} — {formatCalendarDay(poliza.validTo)}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Certificado de cobertura ─────────────────────────────────────────────────────

function CertificadoCard({ poliza, client }: { poliza: AdminPolizaDetail; client: AdminClientDetail }) {
  const status = polizaStatus(poliza)

  return (
    <Paper withBorder radius="md" className="overflow-hidden">
      <div className="flex items-stretch">
        {/* Left accent bar */}
        <div className="w-1.5 shrink-0 bg-gradient-to-b from-ember via-ember/60 to-ember/15" />

        <div className="flex-1 px-5 py-5">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-ember-ring bg-ember-soft text-ember-2">
                <RiskIcon type={poliza.riskType} className="size-4.5" />
              </div>
              <div>
                <div className="text-[9.5px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                  Certificado de Cobertura
                </div>
                <div className="text-[15.5px] font-semibold text-ink">{policyName(poliza)}</div>
              </div>
            </div>
            <div className="shrink-0 text-right">
              <div className="font-mono text-[13px] font-bold text-ink">{poliza.certificateNumber}</div>
              {poliza.endorsementNumber > 0 && (
                <div className="text-[10.5px] text-muted-foreground">Suplemento {poliza.endorsementNumber}</div>
              )}
              <div className="mt-1.5">
                <PolizaStatusBadge status={status} />
              </div>
            </div>
          </div>

          <Divider my="md" />

          {/* Content grid */}
          <div className="grid gap-4 sm:grid-cols-2">
            <section>
              <div className="mb-1.5 text-[9.5px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                Asegurado
              </div>
              <div className="text-[13.5px] font-semibold text-ink">
                {client.firstName} {client.lastName}
              </div>
              <div className="mt-0.5 text-[12px] text-ink-3">DNI {client.dni}</div>
              {client.city && <div className="text-[11.5px] text-muted-foreground">{client.city}</div>}
            </section>

            <section>
              <div className="mb-1.5 text-[9.5px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                Aseguradora
              </div>
              <div className="flex items-center gap-1.5">
                <Building2 className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="text-[13.5px] font-semibold capitalize text-ink">{poliza.company}</span>
              </div>
              {poliza.paymentMethod && (
                <div className="mt-0.5 text-[11.5px] text-muted-foreground">{poliza.paymentMethod}</div>
              )}
            </section>

            {poliza.vehicle && (
              <section>
                <div className="mb-1.5 text-[9.5px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                  Objeto asegurado
                </div>
                <div className="text-[13.5px] font-semibold text-ink">
                  {[poliza.vehicle.brand, poliza.vehicle.model].filter(Boolean).join(' ') || '—'}
                  {poliza.vehicle.year ? ` (${poliza.vehicle.year})` : ''}
                </div>
                <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11.5px] text-ink-3">
                  {poliza.vehicle.licensePlate && <span>Dominio: {poliza.vehicle.licensePlate}</span>}
                  {poliza.vehicle.coverage && <span>Cobertura {poliza.vehicle.coverage}</span>}
                  {poliza.vehicle.type && <span>{poliza.vehicle.type}</span>}
                </div>
                {poliza.vehicle.sumInsured && (
                  <div className="mt-0.5 text-[11.5px] text-muted-foreground">
                    Suma asegurada: {formatCurrency(poliza.vehicle.sumInsured)}
                  </div>
                )}
                {poliza.vehicle.chassisNumber && (
                  <div className="mt-0.5 text-[11px] text-muted-foreground">
                    Chasis: <span className="font-mono">{poliza.vehicle.chassisNumber}</span>
                  </div>
                )}
              </section>
            )}

            <section>
              <div className="mb-1.5 text-[9.5px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                Vigencia
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 text-[12px] text-ink-3">
                  <span className="text-[10px] uppercase tracking-wide text-muted-foreground">Desde</span>
                  <span className="font-medium text-ink">{formatCalendarDay(poliza.validFrom)}</span>
                </div>
                <div className="flex items-center gap-1.5 text-[12px] text-ink-3">
                  <span className="text-[10px] uppercase tracking-wide text-muted-foreground">Hasta</span>
                  <span className="font-medium text-ink">{formatCalendarDay(poliza.validTo)}</span>
                </div>
              </div>
              {poliza.premium && (
                <div className="mt-2 inline-flex items-baseline gap-1">
                  <span className="text-[10.5px] text-muted-foreground">Premio</span>
                  <span className="font-mono text-[16px] font-semibold text-ink tabular-nums">
                    {formatCurrency(poliza.premium)}
                  </span>
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </Paper>
  )
}

// ─── Documentos tab ───────────────────────────────────────────────────────────────

const FORMAT_OPTIONS: { value: DocFormat; label: string; icon: typeof CreditCard }[] = [
  { value: 'triunfo', label: 'Triunfo', icon: Building2 },
  { value: 'credencial', label: 'Credenciales', icon: CreditCard },
  { value: 'certificado', label: 'Certificados', icon: FileText },
]

// ─── Printing ───────────────────────────────────────────────────────────────────

function printableDoc(format: DocFormat, poliza: AdminPolizaDetail, client: AdminClientDetail): ReactNode {
  if (format === 'credencial') {
    return (
      <div className="mx-auto w-[420px] max-w-full">
        <TarjetaCredencial poliza={poliza} client={client} />
      </div>
    )
  }
  return (
    <div className="mx-auto w-[720px] max-w-full">
      <CertificadoCard poliza={poliza} client={client} />
    </div>
  )
}

export function AseguradoDocumentosTab({ client }: { client: AdminClientDetail }) {
  const [format, setFormat] = useState<DocFormat>('triunfo')
  const [printDoc, setPrintDoc] = useState<ReactNode>(null)

  if (client.policies.length === 0) {
    return (
      <PanelState
        kind="empty"
        icon={FileText}
        title="Este asegurado no tiene pólizas, por lo que no hay documentos para emitir."
        bare
      />
    )
  }

  return (
    <Stack gap="md" pb="lg">
      {/* Format switch — fixed equal-width segments, no reflow on change */}
      <SegmentedControl
        fullWidth
        size="sm"
        value={format}
        onChange={value => setFormat(value as DocFormat)}
        data={FORMAT_OPTIONS.map(option => {
          const Icon = option.icon
          return {
            value: option.value,
            label: (
              <span className="flex items-center justify-center gap-1.5">
                <Icon className="size-3.5 shrink-0" />
                {option.label}
              </span>
            ),
          }
        })}
      />

      {format === 'triunfo' ? (
        <Stack gap="md">
          {client.policies.map(poliza => (
            <TriunfoDocumentosCard key={poliza.id} client={client} poliza={poliza} />
          ))}
        </Stack>
      ) : (
        <div className={format === 'credencial' ? 'grid grid-cols-1 gap-5 sm:grid-cols-2' : 'space-y-5'}>
          {client.policies.map(poliza => (
            <div key={poliza.id} className="space-y-2">
              {format === 'credencial' ? (
                <TarjetaCredencial poliza={poliza} client={client} />
              ) : (
                <CertificadoCard poliza={poliza} client={client} />
              )}
              <Group justify="flex-end">
                <Button
                  type="button"
                  variant="subtle"
                  size="compact-sm"
                  onClick={() => setPrintDoc(printableDoc(format, poliza, client))}
                  leftSection={<Download className="size-3.5" />}
                >
                  Descargar PDF
                </Button>
              </Group>
            </div>
          ))}
        </div>
      )}

      {printDoc && <PrintFrame onDone={() => setPrintDoc(null)}>{printDoc}</PrintFrame>}
    </Stack>
  )
}
