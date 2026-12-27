'use client'

import { AlertTriangle, FileText, Loader2, Lock, RefreshCw } from 'lucide-react'
import { Alert, Badge, Box, Button, Group, Paper, Stack, Table, Text } from '@mantine/core'
import type { TemplateRow, TemplatesAccount, TemplatesNumber } from '@/types/api/templates'
import { usePlatformTemplates } from '../hooks/use-platform-templates'
import { useRole } from '../hooks/use-role'
import { categoryLabel, messagingLimitLabel, needsAttention, qualityOf, templateStatus } from '../lib/templates-format'
import { Crossfade, listState } from './crossfade'
import { PageContainer, PageHeader, PanelState } from './panel-ui'

function NumberLine({ number }: { number: TemplatesNumber }) {
  const quality = qualityOf(number.quality)
  const limit = messagingLimitLabel(number.messagingLimit)
  return (
    <li className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px]">
      <span className="font-mono font-medium text-ink tabular-nums">
        {number.number}
        {number.branchName ? <span className="font-sans"> · {number.branchName}</span> : ''}
      </span>
      <span className="inline-flex items-center gap-1 text-muted-foreground">
        <Box w={8} h={8} bg={`${quality.color}.6`} className="rounded-full" aria-hidden />
        {quality.label}
      </span>
      {limit && <span className="text-muted-foreground">· {limit}</span>}
    </li>
  )
}

function TemplateLine({ template }: { template: TemplateRow }) {
  const status = templateStatus(template.status)
  const use = template.use ?? 'No la usa la plataforma'
  return (
    <Table.Tr className={template.inUse ? 'align-top' : 'align-top opacity-70'}>
      <Table.Td pl="md" miw={180}>
        <Text className="font-mono break-all" fz={12.5}>
          {template.name}
        </Text>
        <Text size="xs" c="dimmed">
          {template.language}
        </Text>
        <Text size="xs" c="dimmed" mt={2} className="md:hidden">
          {use}
        </Text>
      </Table.Td>
      <Table.Td className="hidden md:table-cell">
        <Text size="sm" c={template.use ? undefined : 'dimmed'}>
          {use}
        </Text>
      </Table.Td>
      <Table.Td className="hidden lg:table-cell">{categoryLabel(template.category)}</Table.Td>
      <Table.Td pr="md">
        <Badge variant="light" color={status.color} size="sm" radius="sm">
          {status.label}
        </Badge>
        {template.reason && (
          <Text size="xs" c="red" mt={4}>
            {template.reason}
          </Text>
        )}
        {template.status === 'MISSING' && (
          <Text size="xs" c="dimmed" mt={4}>
            {template.managed
              ? 'Se crea sola en la próxima hora. Hasta que Meta la apruebe, los números de esta cuenta no pueden enviarla.'
              : 'Los números de esta cuenta no pueden enviarla.'}
          </Text>
        )}
        {template.inUse && template.use?.endsWith('(texto anterior)') && (
          <Text size="xs" c="dimmed" mt={4}>
            Se sigue mandando hasta que Meta apruebe el texto nuevo.
          </Text>
        )}
      </Table.Td>
    </Table.Tr>
  )
}

function AccountCard({ account }: { account: TemplatesAccount }) {
  const pending = needsAttention(account)
  return (
    <Paper withBorder radius="md" className="overflow-hidden">
      <Group justify="space-between" align="flex-start" gap="sm" px="md" py="sm" className="border-b border-line-2">
        <div className="min-w-0">
          <Text fz={14} fw={600}>
            {account.wabaName ?? 'Cuenta sin nombre'}
          </Text>
          <ul className="mt-1.5 space-y-1">
            {account.numbers.map(number => (
              <NumberLine key={number.number} number={number} />
            ))}
          </ul>
        </div>
        {pending > 0 && (
          <Badge variant="light" color="red" size="sm" radius="sm" tt="none">
            {pending === 1 ? '1 plantilla necesaria sin aprobar' : `${pending} plantillas necesarias sin aprobar`}
          </Badge>
        )}
      </Group>
      {account.error ? (
        <Alert variant="light" color="yellow" radius="md" m="md" icon={<AlertTriangle className="size-4" />}>
          {account.error}
        </Alert>
      ) : account.templates.length === 0 ? (
        <Text size="sm" c="dimmed" px="md" py="sm">
          Esta cuenta no tiene plantillas en Meta.
        </Text>
      ) : (
        <Table fz={13} verticalSpacing={8} highlightOnHover className="table-fixed">
          <Table.Thead className="bg-secondary/40">
            <Table.Tr className="text-[11px] tracking-wide whitespace-nowrap text-muted-foreground uppercase [&>th]:font-medium">
              <Table.Th pl="md" className="md:w-[36%] lg:w-[32%]">
                Plantilla
              </Table.Th>
              <Table.Th className="hidden md:table-cell md:w-[34%] lg:w-[30%]">Uso</Table.Th>
              <Table.Th className="hidden lg:table-cell lg:w-[12%]">Categoría</Table.Th>
              <Table.Th pr="md">Estado</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {account.templates.map(template => (
              <TemplateLine key={`${template.name}:${template.language}`} template={template} />
            ))}
          </Table.Tbody>
        </Table>
      )}
    </Paper>
  )
}

/** "Plantillas": the owner's view of every organization's Meta templates, account by account. */
export function TemplatesView() {
  const { isDeveloper, isLoading: roleLoading } = useRole()
  const { data, isLoading, isError, isFetching, refetch } = usePlatformTemplates(isDeveloper)

  if (!roleLoading && !isDeveloper) {
    return (
      <PageContainer>
        <PanelState kind="empty" icon={Lock} title="Acceso restringido." />
      </PageContainer>
    )
  }

  const checkedAt = data
    ? new Date(data.checkedAt).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })
    : null

  return (
    <PageContainer>
      <PageHeader
        title="Plantillas"
        icon={FileText}
        description="Las plantillas de Meta de cada cuenta de WhatsApp: si están aprobadas, para qué las usa la plataforma y cuáles le faltan. Cada plantilla vive en una sola cuenta, y un número solo puede enviar las de la suya. Los avisos y los textos de las campañas se crean solos en cada cuenta, al conectar un número y una vez por hora; Meta revisa cada copia. Cuando cambia el texto de un aviso, mientras Meta revisa el nuevo se sigue mandando el anterior."
        actions={
          <>
            {checkedAt && (
              <Text size="xs" c="dimmed">
                Consultado a las <span className="font-mono tabular-nums">{checkedAt}</span>
              </Text>
            )}
            <Button
              type="button"
              size="xs"
              variant="default"
              onClick={() => refetch()}
              disabled={isFetching}
              leftSection={
                isFetching ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />
              }
            >
              Consultar a Meta
            </Button>
          </>
        }
      />

      <Crossfade
        swapKey={listState({ isLoading: roleLoading || isLoading, isError, isEmpty: data?.organizations.length === 0 })}
      >
        {isError && <PanelState kind="error" title="No se pudieron consultar las plantillas." />}
        {(roleLoading || isLoading) && <PanelState kind="loading" skeleton="rows" />}
        {data && data.organizations.length === 0 && (
          <PanelState kind="empty" title="Ninguna organización tiene un número de WhatsApp conectado." />
        )}

        <Stack gap="xl">
          {data?.organizations.map(org => (
            <section key={org.id}>
              <Text component="h2" fz={15} fw={600} mb="sm">
                {org.name}
              </Text>
              <Stack gap="sm">
                {org.accounts.map(account => (
                  <AccountCard key={account.id} account={account} />
                ))}
              </Stack>
            </section>
          ))}
        </Stack>
      </Crossfade>
    </PageContainer>
  )
}
