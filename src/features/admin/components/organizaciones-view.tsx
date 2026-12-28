'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Building2, KeyRound, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Group, Paper, Select, Skeleton, Table, Text } from '@mantine/core'
import { useRole } from '../hooks/use-role'
import { useOrganizations, useOrganizationMutations } from '../hooks/use-organizations'
import { usePlatformZones } from '../hooks/use-platform-structure'
import { apiErrorMessage } from '../lib/api-error-message'
import { OrganizationZoneSelect } from './organizacion-zona'
import { PrincipalFormDialog, type PrincipalFormValues } from './principal-form-dialog'
import { Crossfade } from './crossfade'
import { PageContainer, PageHeader, PanelState } from './panel-ui'
import { useAddressFilters } from '../hooks/use-address'
import { ZONE_PARAM } from '../hooks/use-network-list-filter'
import { NO_ZONE } from '../lib/network'

/** The zone filter: every zone, one of them, or the organizations in none. */
const ALL_ZONES = 'all'
const ADDRESS_FILTERS = { zoneKey: ZONE_PARAM }

const HEAD_ROW = 'text-[11px] tracking-wide whitespace-nowrap text-muted-foreground uppercase [&>th]:font-medium'
const NUM = 'font-mono whitespace-nowrap tabular-nums'

export function OrganizacionesView() {
  const router = useRouter()
  const { isDeveloper, isLoading: roleLoading } = useRole()
  const { data: orgs, isLoading } = useOrganizations(isDeveloper)
  const { data: zones = [], isSuccess: zonesLoaded } = usePlatformZones(isDeveloper)
  const { create } = useOrganizationMutations()
  const [createOpen, setCreateOpen] = useState(false)
  const [{ zoneKey: linkedZone }, setFilters] = useAddressFilters(ADDRESS_FILTERS)
  // A link may name a zone that is gone.
  const zoneGone = typeof linkedZone === 'number' && zonesLoaded && !zones.some(zone => zone.id === linkedZone)
  const zoneKey = zoneGone ? null : linkedZone

  if (!roleLoading && !isDeveloper) {
    return (
      <PageContainer>
        <PanelState
          kind="empty"
          icon={KeyRound}
          title="Acceso restringido"
          hint="Solo Developer (Lumar) gestiona las organizaciones."
        />
      </PageContainer>
    )
  }

  const visible = (orgs ?? []).filter(org =>
    zoneKey === null ? true : zoneKey === NO_ZONE ? !org.zone : org.zone?.id === zoneKey,
  )

  const createOrganization = (values: PrincipalFormValues) =>
    create.mutate(
      {
        name: values.name,
        zoneId: values.zoneId,
        ...(values.masterCode ? { masterCode: values.masterCode } : {}),
        ...(values.codes.length ? { codes: values.codes } : {}),
        ...(values.adminEmail ? { adminEmail: values.adminEmail } : {}),
      },
      {
        onSuccess: created => {
          toast.success(
            created.invitationSent && values.adminEmail
              ? `Principal ${created.name} creado. Le enviamos una invitación a ${values.adminEmail}.`
              : `Principal ${created.name} creado, sin usuarios todavía.`,
          )
          setCreateOpen(false)
          router.push(`/admin/organizaciones/${created.id}`)
        },
        onError: error => toast.error(apiErrorMessage(error, 'No se pudo crear la organización.')),
      },
    )

  return (
    <PageContainer>
      <PageHeader
        title="Organizaciones"
        icon={Building2}
        description="Cada organización es un principal: sus códigos, sus números y sus usuarios. La zona decide qué Owners la ven."
        actions={
          <Button onClick={() => setCreateOpen(true)} leftSection={<Plus className="size-4" />}>
            Nueva organización
          </Button>
        }
      />

      <Group gap="xs" mb="md">
        <Text component="label" htmlFor="org-zone-filter" size="sm" c="dimmed">
          Zona
        </Text>
        <Select
          id="org-zone-filter"
          size="sm"
          w={200}
          allowDeselect={false}
          value={zoneKey === null ? ALL_ZONES : String(zoneKey)}
          onChange={value =>
            setFilters({
              zoneKey: value === null || value === ALL_ZONES ? null : value === NO_ZONE ? NO_ZONE : Number(value),
            })
          }
          data={[
            { value: ALL_ZONES, label: 'Todas' },
            ...zones.map(zone => ({ value: String(zone.id), label: zone.name })),
            { value: NO_ZONE, label: 'Sin zona' },
          ]}
        />
      </Group>

      <Crossfade swapKey={isLoading ? 'loading' : visible.length === 0 ? 'empty' : 'ready'}>
        <Paper withBorder radius="md" className="overflow-hidden">
          <Table.ScrollContainer minWidth={720}>
            <Table fz={13} verticalSpacing={8} highlightOnHover>
              <Table.Thead className="bg-secondary/40">
                <Table.Tr className={HEAD_ROW}>
                  <Table.Th pl="md">Organización</Table.Th>
                  <Table.Th>Zona</Table.Th>
                  <Table.Th ta="right">Códigos</Table.Th>
                  <Table.Th ta="right">Usuarios</Table.Th>
                  <Table.Th ta="right">Números</Table.Th>
                  <Table.Th w={110} pr="md" />
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {isLoading &&
                  Array.from({ length: 2 }).map((_, i) => (
                    <Table.Tr key={i}>
                      <Table.Td pl="md">
                        <Skeleton h={16} w={176} />
                      </Table.Td>
                      <Table.Td>
                        <Skeleton h={16} w={96} />
                      </Table.Td>
                      <Table.Td>
                        <Skeleton h={16} w={40} ml="auto" />
                      </Table.Td>
                      <Table.Td>
                        <Skeleton h={16} w={40} ml="auto" />
                      </Table.Td>
                      <Table.Td>
                        <Skeleton h={16} w={40} ml="auto" />
                      </Table.Td>
                      <Table.Td pr="md">
                        <Skeleton h={28} w={64} ml="auto" />
                      </Table.Td>
                    </Table.Tr>
                  ))}

                {orgs && visible.length === 0 && (
                  <Table.Tr>
                    <Table.Td colSpan={6} p={0}>
                      <PanelState
                        kind="empty"
                        icon={Building2}
                        title={
                          orgs.length === 0 ? 'Todavía no hay organizaciones.' : 'Ninguna organización en esa zona.'
                        }
                        bare
                      />
                    </Table.Td>
                  </Table.Tr>
                )}

                {visible.map(o => (
                  <Table.Tr key={o.id}>
                    <Table.Td pl="md">
                      <Text size="sm" fw={500}>
                        {o.name}
                      </Text>
                      <Text size="xs" c="dimmed">
                        {o.masterCode ? (
                          <>
                            master <span className="font-mono tabular-nums">{o.masterCode}</span> ·{' '}
                          </>
                        ) : (
                          ''
                        )}
                        {o.slug}
                        {!o.isActive && ' · inactiva'}
                      </Text>
                    </Table.Td>
                    <Table.Td>
                      <OrganizationZoneSelect organization={o} zones={zones} />
                    </Table.Td>
                    <Table.Td ta="right" className={NUM}>
                      {o.counts.codes}
                    </Table.Td>
                    <Table.Td ta="right" className={NUM}>
                      {o.counts.users}
                    </Table.Td>
                    <Table.Td ta="right" className={NUM}>
                      {o.counts.phoneNumbers}
                    </Table.Td>
                    <Table.Td pr="md" ta="right">
                      <Button component={Link} href={`/admin/organizaciones/${o.id}`} variant="subtle" size="xs">
                        Gestionar
                      </Button>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        </Paper>
      </Crossfade>

      <PrincipalFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Nueva organización"
        description="Un principal nuevo con sus productores. Su primer SuperAdmin, si lo cargás, entra por invitación."
        zones={zones}
        zoneRequired={false}
        masterRequired={false}
        withFirstAccount
        saving={create.isPending}
        submitLabel="Crear organización"
        onSubmit={createOrganization}
      />
    </PageContainer>
  )
}
