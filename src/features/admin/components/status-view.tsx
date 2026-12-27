'use client'

import type { ReactNode } from 'react'
import { Activity, CircleCheck, RefreshCw, Sparkles, TriangleAlert } from 'lucide-react'
import { Alert, Badge, Button, Group, Paper, Stack, Text } from '@mantine/core'
import { cn } from '@/lib/utils'
import type {
  IntegrationComponent,
  IntegrationIncident,
  IntegrationState,
  StatusOverview,
  TriunfoAccess,
  WhatsappNumberStatus,
} from '@/types/api/status'
import { useIntegrationStatus } from '../hooks/use-integration-status'
import { useRole } from '../hooks/use-role'
import { useTenantQueriesEnabled } from '../hooks/use-tenant-queries'
import { NetworkFilter } from './network-filter'
import { RequirePrincipal } from './require-principal'
import { numberLabel } from '../lib/number-label'
import {
  blameLabel,
  COMPONENT_COPY,
  diagnose,
  downloadsState,
  failingNames,
  failuresLabel,
  formatDuration,
  formatWhen,
  isDocumentDownload,
  STATE_LABELS,
  tokenExpiresSoon,
  usesTriunfo,
  whatsappProblem,
} from '../lib/integration-status'
import { Crossfade, listState } from './crossfade'
import { PageContainer, PageHeader, PanelState } from './panel-ui'

/**
 * How the services the panel and the bot depend on are answering: each of
 * Triunfo's web services, InfoAuto's catalogs and the WhatsApp numbers. When
 * one fails it says since when, what it answers and, as the AI model reads it,
 * what is failing and whose fault it is, so the office can tell its clients it
 * is not on our end. Everyone in the office sees it.
 */
export function StatusView() {
  // The Developer reads the platform's global view: every organization, with the raw samples.
  // An Owner reads its acting principal's view, so nothing loads without one.
  const { isDeveloper } = useRole()
  const tenantEnabled = useTenantQueriesEnabled()
  const { data, isLoading, isError, refetch, isFetching } = useIntegrationStatus({
    enabled: isDeveloper || tenantEnabled,
  })

  return (
    <PageContainer>
      <PageHeader
        title="Status"
        icon={Activity}
        description="Cómo responden los servicios externos de los que dependen el panel y el bot. Cuando uno falla, acá se ve desde cuándo, qué responde y de qué lado está el problema."
        actions={
          <>
            <NetworkFilter showProducer={false} />
            {(isDeveloper || tenantEnabled) && (
              <Button
                variant="default"
                onClick={() => refetch()}
                loading={isFetching}
                leftSection={<RefreshCw className="size-4" />}
              >
                Actualizar
              </Button>
            )}
          </>
        }
      />

      <RequirePrincipal showFilter={false}>
        <Crossfade swapKey={listState({ isLoading, isError: isError || (!isLoading && !data) })}>
          {isLoading ? (
            <PanelState kind="loading" skeleton="rows" />
          ) : isError || !data ? (
            <PanelState kind="error" title="No se pudo cargar el estado de los servicios." />
          ) : (
            <Stack gap="lg">
              <Summary overview={data} />
              <TriunfoGroup overview={data} isDeveloper={isDeveloper} />
              <ServiceGroup title="InfoAuto" description="El catálogo de vehículos con el que se cotiza.">
                {data.components
                  .filter(c => c.key.startsWith('infoauto.'))
                  .map(component => (
                    <ComponentRow key={component.key} component={component} isDeveloper={isDeveloper} />
                  ))}
              </ServiceGroup>
              <ServiceGroup
                title="WhatsApp"
                description="Los números conectados a Meta por los que atienden el bot y la oficina."
              >
                {data.whatsapp.length === 0 ? (
                  <Text size="sm" c="dimmed" p="md">
                    No hay números para mostrar.
                  </Text>
                ) : (
                  data.whatsapp.map(number => <WhatsappRow key={number.id} number={number} isDeveloper={isDeveloper} />)
                )}
              </ServiceGroup>
              <History incidents={data.incidents} />
              <Text size="xs" c="dimmed">
                Revisado <span className="font-mono tabular-nums">{formatWhen(data.checkedAt)}</span>. El estado sale de
                los pedidos reales del bot y del panel: un servicio que nadie usa se vuelve a mirar en el próximo
                pedido.
              </Text>
            </Stack>
          )}
        </Crossfade>
      </RequirePrincipal>
    </PageContainer>
  )
}

function Summary({ overview }: { overview: StatusOverview }) {
  const failing = failingNames(overview)
  if (failing.length === 0) {
    return (
      <Alert
        variant="light"
        color="green"
        radius="md"
        role="note"
        icon={<CircleCheck className="size-5" />}
        title="Todo funciona"
      />
    )
  }
  return (
    <Alert variant="light" color="red" radius="md" icon={<TriangleAlert className="size-5" />}>
      <Text size="sm">
        <span className="font-semibold">
          {failing.length === 1
            ? 'Hay un servicio que no funciona'
            : `Hay ${failing.length} servicios que no funcionan`}
        </span>
        : {failing.join(', ')}.
      </Text>
    </Alert>
  )
}

function TriunfoGroup({ overview, isDeveloper }: { overview: StatusOverview; isDeveloper: boolean }) {
  const triunfo = usesTriunfo(overview)
  const components = overview.components.filter(c => c.key.startsWith('triunfo.'))
  const downloads = components.filter(c => isDocumentDownload(c.key))
  return (
    <ServiceGroup title="Triunfo" description="La aseguradora: cotizaciones, documentación de pólizas y cartera.">
      {isDeveloper ? (
        <OrganizationsAccessRow failing={overview.triunfoAccess} />
      ) : (
        overview.triunfoAccess.map(access => <OwnAccessRow key={access.producerId} access={access} />)
      )}
      {triunfo &&
        components.map(component =>
          !isDocumentDownload(component.key) ? (
            <ComponentRow key={component.key} component={component} isDeveloper={isDeveloper} />
          ) : component === downloads[0] ? (
            <DownloadsRow key="downloads" downloads={downloads} isDeveloper={isDeveloper} />
          ) : null,
        )}
    </ServiceGroup>
  )
}

/** The dot and the badge of each state. */
const STATE_DOT: Record<IntegrationState, string> = {
  operational: 'bg-emerald-500 dark:bg-emerald-400',
  failing: 'bg-red-500 dark:bg-red-400',
  unknown: 'bg-faint',
}

const STATE_COLOR: Record<IntegrationState, 'green' | 'red' | 'gray'> = {
  operational: 'green',
  failing: 'red',
  unknown: 'gray',
}

function ServiceGroup({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <div>
        <Text component="h2" fz={14} fw={600}>
          {title}
        </Text>
        <Text size="xs" c="dimmed">
          {description}
        </Text>
      </div>
      <Paper withBorder radius="md" className="divide-y divide-line-2 overflow-hidden">
        {children}
      </Paper>
    </section>
  )
}

function Row({
  name,
  description,
  state,
  stateLabel,
  meta,
  children,
}: {
  name: string
  description: string
  state: IntegrationState
  stateLabel?: string
  meta?: string
  children?: ReactNode
}) {
  return (
    <div className="px-4 py-3">
      <Group justify="space-between" align="flex-start" gap="md" wrap="nowrap">
        <Group align="flex-start" gap={10} wrap="nowrap" className="min-w-0 flex-1">
          <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', STATE_DOT[state])} />
          <div className="min-w-0">
            <Text size="sm" fw={500}>
              {name}
            </Text>
            <Text size="xs" c="dimmed">
              {description}
            </Text>
          </div>
        </Group>
        <Stack align="flex-end" gap={4} maw="45%" className="shrink-0">
          <StatePill state={state} label={stateLabel} />
          {meta && (
            <Text size="xs" c="dimmed" ta="right">
              {meta}
            </Text>
          )}
        </Stack>
      </Group>
      {children}
    </div>
  )
}

function StatePill({ state, label }: { state: IntegrationState; label?: string }) {
  return (
    <Badge variant="light" color={STATE_COLOR[state]} size="sm" radius="sm" className="whitespace-nowrap">
      {label ?? STATE_LABELS[state]}
    </Badge>
  )
}

function ComponentRow({ component, isDeveloper }: { component: IntegrationComponent; isDeveloper: boolean }) {
  const copy = COMPONENT_COPY[component.key]
  const meta =
    component.status === 'unknown'
      ? 'Todavía no se usó'
      : component.lastSuccessAt
        ? `Último uso correcto: ${formatWhen(component.lastSuccessAt)}`
        : undefined
  return (
    <Row name={copy.name} description={copy.usedFor} state={component.status} meta={meta}>
      {component.incident && (
        <IncidentDetail
          incident={component.incident}
          isDeveloper={isDeveloper}
          lastSuccessAt={component.lastSuccessAt}
        />
      )}
    </Row>
  )
}

/** Every PDF in one row, each document with its own state: one can fail while the rest come down. */
function DownloadsRow({ downloads, isDeveloper }: { downloads: IntegrationComponent[]; isDeveloper: boolean }) {
  const failing = downloads.filter(d => d.status === 'failing')
  return (
    <Row
      name="Descarga de PDFs"
      description="Cada documento se baja desde su propia página de TriunfoNet, así que puede fallar uno solo."
      state={downloadsState(downloads)}
      stateLabel={
        failing.length === 0 ? undefined : `${failing.length} ${failing.length === 1 ? 'no funciona' : 'no funcionan'}`
      }
    >
      <ul className="mt-3 grid gap-x-6 gap-y-1.5 pl-[18px] text-[12.5px] sm:grid-cols-2">
        {downloads.map(download => (
          <li key={download.key} className="flex items-baseline justify-between gap-3">
            <span className="flex items-baseline gap-2 text-ink">
              <span className={cn('size-1.5 shrink-0 translate-y-[-1px] rounded-full', STATE_DOT[download.status])} />
              {COMPONENT_COPY[download.key].document}
            </span>
            <span
              className={cn(
                'text-right whitespace-nowrap text-muted-foreground',
                download.status === 'failing' && 'font-medium text-red-700 dark:text-red-300',
              )}
            >
              {download.status === 'operational' && download.lastSuccessAt
                ? `Funciona · ${formatWhen(download.lastSuccessAt)}`
                : STATE_LABELS[download.status]}
            </span>
          </li>
        ))}
      </ul>
      {failing.map(
        download =>
          download.incident && (
            <IncidentDetail
              key={download.key}
              incident={download.incident}
              isDeveloper={isDeveloper}
              lastSuccessAt={download.lastSuccessAt}
            />
          ),
      )}
    </Row>
  )
}

function IncidentDetail({
  incident,
  isDeveloper,
  lastSuccessAt,
}: {
  incident: IntegrationIncident
  isDeveloper: boolean
  lastSuccessAt: string | null
}) {
  const copy = COMPONENT_COPY[incident.key]
  const diagnosis = diagnose(copy.provider, incident)
  const explanation = incident.explanation
  return (
    <ProblemBox
      title={copy.document ? `${copy.document}: ${diagnosis.title.toLowerCase()}` : diagnosis.title}
      detail={explanation?.text ?? diagnosis.detail}
      aside={
        explanation && (
          <Badge variant="light" color="red" size="sm" radius="sm" tt="none" className="whitespace-nowrap">
            Responsable: {blameLabel(explanation.blame, copy.provider)}
          </Badge>
        )
      }
    >
      {explanation && (
        <p className="mt-1 flex items-center gap-1 text-[12px] opacity-75">
          <Sparkles className="size-3" /> Explicado por IA {formatWhen(explanation.at)}
        </p>
      )}
      {incident.answer && (
        <p className="mt-2">
          <span className="font-medium">Qué responde {copy.provider}:</span> «{incident.answer}»
        </p>
      )}
      <dl className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2">
        <Fact label="Desde">
          <span className="font-mono tabular-nums">{formatWhen(incident.startedAt)}</span> (
          {formatDuration(incident.startedAt, null)}) · {failuresLabel(incident.failures)}, el último{' '}
          <span className="font-mono tabular-nums">{formatWhen(incident.lastFailureAt)}</span>
        </Fact>
        <Fact label="Responsable">{explanation?.blameReason || diagnosis.origin}</Fact>
        <Fact label="Qué afecta">{copy.impact}</Fact>
        <Fact label="Para que vuelva a andar">{diagnosis.resolution}</Fact>
      </dl>
      <details className="mt-3 text-[12px]">
        <summary className="cursor-pointer select-none opacity-80">Detalle técnico</summary>
        <p className="mt-1 break-words">
          {incident.message}
          {lastSuccessAt ? ` · funcionó por última vez ${formatWhen(lastSuccessAt)}` : ''}
        </p>
        {isDeveloper && incident.sample && (
          <pre className="mt-1 max-h-48 overflow-auto rounded-md bg-card p-2 font-mono text-[11px] break-all whitespace-pre-wrap text-ink">
            {incident.sample}
          </pre>
        )}
      </details>
    </ProblemBox>
  )
}

function ProblemBox({
  title,
  detail,
  aside,
  children,
}: {
  title: string
  detail: string
  aside?: ReactNode
  children?: ReactNode
}) {
  return (
    <Alert variant="light" color="red" radius="md" role="note" mt="sm" p="sm" className="text-[13px]">
      <Group justify="space-between" align="flex-start" gap="xs">
        <p className="font-semibold">{title}</p>
        {aside}
      </Group>
      <p className="mt-1">{detail}</p>
      {children}
    </Alert>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[11px] font-medium tracking-wide uppercase opacity-75">{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

function OwnAccessRow({ access }: { access: TriunfoAccess }) {
  if (!access.configured) {
    return (
      <Row
        name="Usuario de TriunfoNet"
        description={`${access.producerName} no tiene Triunfo conectado, así que sus servicios no se usan.`}
        state="unknown"
        stateLabel="No conectado"
      />
    )
  }
  return (
    <Row
      name="Usuario de TriunfoNet"
      description={`El usuario y la contraseña de ${access.producerName} en Triunfo.`}
      state={access.failingSince ? 'failing' : 'operational'}
      stateLabel={access.failingSince ? 'Rechazado' : undefined}
    >
      {access.failingSince && (
        <ProblemBox
          title="Triunfo rechaza el usuario y la contraseña"
          detail={`Desde ${formatWhen(access.failingSince)}${
            access.failureMessage ? ` Triunfo responde «${access.failureMessage}»` : ''
          }. Mientras tanto no se puede cotizar ni pedir documentación, y la cartera no se actualiza.`}
        >
          <p className="mt-2">Si cambiaron la contraseña de TriunfoNet, avisá a soporte para cargar la nueva.</p>
        </ProblemBox>
      )}
    </Row>
  )
}

function OrganizationsAccessRow({ failing }: { failing: TriunfoAccess[] }) {
  return (
    <Row
      name="Usuarios de TriunfoNet"
      description={
        failing.length === 0
          ? 'Triunfo acepta el usuario de todas las organizaciones.'
          : 'Triunfo rechaza el usuario de estas organizaciones.'
      }
      state={failing.length === 0 ? 'operational' : 'failing'}
    >
      {failing.length > 0 && (
        <Alert variant="light" color="red" radius="md" role="note" mt="sm" p="sm">
          <ul className="flex flex-col gap-1.5 text-[13px]">
            {failing.map(access => (
              <li key={access.producerId}>
                <span className="font-medium">{access.producerName}</span>: rechazado desde{' '}
                <span className="font-mono tabular-nums">{formatWhen(access.failingSince as string)}</span>
                {access.failureMessage ? ` («${access.failureMessage}»)` : ''}
              </li>
            ))}
          </ul>
        </Alert>
      )}
    </Row>
  )
}

function WhatsappRow({ number, isDeveloper }: { number: WhatsappNumberStatus; isDeveloper: boolean }) {
  const problem = whatsappProblem(number)
  return (
    <Row
      name={numberLabel(number)}
      description={isDeveloper ? number.producerName : 'Número de WhatsApp conectado a Meta.'}
      state={number.status}
      stateLabel={number.status === 'failing' ? 'Desconectado' : undefined}
      meta={
        tokenExpiresSoon(number) && number.tokenExpiresAt
          ? `El permiso de Meta vence ${formatWhen(number.tokenExpiresAt)}`
          : undefined
      }
    >
      {problem && (
        <ProblemBox title={problem.title} detail={problem.detail}>
          <p className="mt-2">{problem.resolution}</p>
        </ProblemBox>
      )}
    </Row>
  )
}

function History({ incidents }: { incidents: IntegrationIncident[] }) {
  return (
    <section className="flex flex-col gap-2">
      <div>
        <Text component="h2" fz={14} fw={600}>
          Historial
        </Text>
        <Text size="xs" c="dimmed">
          Las fallas de los últimos 30 días.
        </Text>
      </div>
      <Paper withBorder radius="md" className="overflow-hidden">
        {incidents.length === 0 ? (
          <Text size="sm" c="dimmed" p="md">
            Ningún servicio falló en los últimos 30 días.
          </Text>
        ) : (
          <ul className="divide-y divide-line-2">
            {incidents.map(incident => {
              const copy = COMPONENT_COPY[incident.key]
              return (
                <li
                  key={incident.id}
                  className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3"
                >
                  <div className="min-w-0">
                    <Text size="sm">
                      <span className="font-medium">{copy.name}</span>
                      <span className="text-muted-foreground"> · {copy.provider}</span>
                    </Text>
                    <Text size="xs" c="dimmed">
                      {diagnose(copy.provider, incident).title}
                      {incident.httpStatus ? ` (error ${incident.httpStatus})` : ''} ·{' '}
                      {failuresLabel(incident.failures)}
                      {incident.explanation
                        ? ` · Responsable: ${blameLabel(incident.explanation.blame, copy.provider)}`
                        : ''}
                    </Text>
                  </div>
                  <Text size="xs" c="dimmed" className="font-mono tabular-nums">
                    {formatWhen(incident.startedAt)} →{' '}
                    {incident.endedAt ? (
                      formatWhen(incident.endedAt)
                    ) : (
                      <span className="font-medium text-red-700 dark:text-red-300">sigue</span>
                    )}{' '}
                    ({formatDuration(incident.startedAt, incident.endedAt)})
                  </Text>
                </li>
              )
            })}
          </ul>
        )}
      </Paper>
    </section>
  )
}
