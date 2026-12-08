'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  FolderPlus,
  KeyRound,
  MoreHorizontal,
  Network,
  Pencil,
  ShieldOff,
  Trash2,
  UserMinus,
  UserPlus,
} from 'lucide-react'
import { toast } from 'sonner'
import { ActionIcon, Badge, Button, Group, Menu, Paper, Skeleton, Stack, Table, Text } from '@mantine/core'
import type { CreateZoneRequest, Zone } from '@/types/api/hierarchy'
import type { PlatformOwner, PlatformZone } from '@/types/api/platform'
import {
  usePlatformOwnerActions,
  usePlatformOwners,
  usePlatformZoneActions,
  usePlatformZones,
} from '../hooks/use-platform-structure'
import type { AccountAccessAction } from '../hooks/use-account-access'
import { useOrganizations } from '../hooks/use-organizations'
import { useRole } from '../hooks/use-role'
import { apiErrorMessage } from '../lib/api-error-message'
import { AccountAccessDialog, TwoFactorBadge } from './account-access-dialog'
import { ConfirmActionDialog } from './confirm-action-dialog'
import { EditOwnerDialog, NewOwnerDialog } from './owner-form-dialog'
import { ZoneFormDialog } from './zone-form-dialog'
import { PageContainer, PageHeader, PanelState } from './panel-ui'

const HEAD_ROW = 'text-[11px] tracking-wide whitespace-nowrap text-muted-foreground uppercase [&>th]:font-medium'

function ownerName(owner: { name: string | null; email: string }): string {
  return owner.name ?? owner.email
}

/**
 * "Owners y zonas" (plan §6.4), the Developer's: the Owners with their zones and their own principal, and the
 * platform's zones. The platform never chooses or changes a password or an e-mail: a new Owner is invited by a mailed
 * link, and one who lost access gets a new link.
 */
export function OwnersZonesView() {
  const { isDeveloper, isLoading: roleLoading } = useRole()
  const owners = usePlatformOwners(isDeveloper)
  const zones = usePlatformZones(isDeveloper)
  // Principals in no zone (plan §6.4, the "Sin zona" group): only an Owner whose own principal it is reaches one.
  const organizations = useOrganizations(isDeveloper)
  const ownerActions = usePlatformOwnerActions()
  const zoneActions = usePlatformZoneActions()

  const [newOwnerOpen, setNewOwnerOpen] = useState(false)
  const [editing, setEditing] = useState<PlatformOwner | null>(null)
  const [access, setAccess] = useState<{ action: AccountAccessAction; owner: PlatformOwner } | null>(null)
  const [demoting, setDemoting] = useState<PlatformOwner | null>(null)
  const [zoneDialog, setZoneDialog] = useState<{ zone: Zone | null } | null>(null)
  const [zoneToDelete, setZoneToDelete] = useState<PlatformZone | null>(null)

  if (!roleLoading && !isDeveloper) {
    return (
      <PageContainer>
        <PanelState kind="empty" icon={KeyRound} title="Solo Developer (Lumar) gestiona los Owners y las zonas." />
      </PageContainer>
    )
  }

  const zoneList = zones.data ?? []
  const unzoned = (organizations.data ?? []).filter(org => org.zone === null)
  const unzonedOwners = (owners.data ?? []).filter(owner => unzoned.some(org => org.id === owner.home.id))

  const demote = () => {
    if (!demoting) return
    ownerActions.demoteOwner.mutate(demoting.id, {
      onSuccess: () => {
        toast.success(`${ownerName(demoting)} volvió a ser SuperAdmin de ${demoting.home.name}`)
        setDemoting(null)
      },
      onError: error => {
        toast.error(apiErrorMessage(error, 'No se pudo bajar a SuperAdmin.'))
        setDemoting(null)
      },
    })
  }

  const saveZone = (data: CreateZoneRequest) => {
    const current = zoneDialog?.zone
    const options = {
      onSuccess: () => {
        toast.success(current ? 'Zona actualizada' : `Zona creada: ${data.name}`)
        setZoneDialog(null)
      },
      onError: (error: unknown) => toast.error(apiErrorMessage(error, 'No se pudo guardar la zona.')),
    }
    if (current) zoneActions.updateZone.mutate({ id: current.id, data }, options)
    else zoneActions.createZone.mutate(data, options)
  }

  const deleteZone = () => {
    if (!zoneToDelete) return
    zoneActions.removeZone.mutate(zoneToDelete.id, {
      onSuccess: () => {
        toast.success(`Zona borrada: ${zoneToDelete.name}`)
        setZoneToDelete(null)
      },
      onError: error => {
        toast.error(apiErrorMessage(error, 'No se pudo borrar la zona.'))
        setZoneToDelete(null)
      },
    })
  }

  return (
    <PageContainer>
      <PageHeader
        title="Owners y zonas"
        icon={Network}
        description="Cada Owner maneja una o más zonas y ve sus principales, además del suyo propio. Las zonas agrupan principales; un principal se mueve de zona desde Organizaciones."
      />

      <Stack gap="xl">
        {/* ── Owners ── */}
        <section className="flex flex-col gap-3">
          <Group justify="space-between" align="flex-end" gap="sm">
            <div>
              <Text component="h2" fz={15} fw={600}>
                Owners
              </Text>
              <Text size="sm" c="dimmed">
                Se crean por invitación: la persona elige su contraseña desde el enlace que le llega.
              </Text>
            </div>
            <Button onClick={() => setNewOwnerOpen(true)} leftSection={<UserPlus className="size-4" />}>
              Nuevo Owner
            </Button>
          </Group>

          <Paper withBorder radius="md" className="overflow-hidden">
            <Table.ScrollContainer minWidth={640}>
              <Table fz={13} verticalSpacing={8} highlightOnHover>
                <Table.Thead className="bg-secondary/40">
                  <Table.Tr className={HEAD_ROW}>
                    <Table.Th pl="md">Owner</Table.Th>
                    <Table.Th>Principal propio</Table.Th>
                    <Table.Th>Zonas</Table.Th>
                    <Table.Th w={48} pr="md" />
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {owners.isLoading && (
                    <Table.Tr>
                      <Table.Td colSpan={4} px="md">
                        <Skeleton h={16} />
                      </Table.Td>
                    </Table.Tr>
                  )}
                  {owners.isError && (
                    <Table.Tr>
                      <Table.Td colSpan={4} p={0}>
                        <PanelState kind="error" title="No se pudieron cargar los Owners." bare />
                      </Table.Td>
                    </Table.Tr>
                  )}
                  {owners.data?.length === 0 && (
                    <Table.Tr>
                      <Table.Td colSpan={4} p={0}>
                        <PanelState kind="empty" title="Todavía no hay Owners." bare />
                      </Table.Td>
                    </Table.Tr>
                  )}
                  {owners.data?.map(owner => (
                    <Table.Tr key={owner.id}>
                      <Table.Td pl="md">
                        <Group gap={6} wrap="wrap">
                          <Text size="sm" fw={500}>
                            {ownerName(owner)}
                          </Text>
                          <TwoFactorBadge enabled={owner.twoFactorEnabled} />
                        </Group>
                        {owner.name && (
                          <Text size="xs" c="dimmed">
                            {owner.email}
                          </Text>
                        )}
                      </Table.Td>
                      <Table.Td>
                        <Link href={`/admin/organizaciones/${owner.home.id}`} className="hover:underline">
                          {owner.home.name}
                        </Link>
                      </Table.Td>
                      <Table.Td>
                        {owner.zones.length > 0 ? (
                          <Group gap={4}>
                            {owner.zones.map(zone => (
                              <Badge key={zone.id} variant="light" color="gray" size="sm" radius="sm" tt="none">
                                {zone.name}
                              </Badge>
                            ))}
                          </Group>
                        ) : (
                          <Text size="xs" c="dimmed">
                            Sin zonas: ve solo su principal
                          </Text>
                        )}
                      </Table.Td>
                      <Table.Td pr="md" ta="right">
                        <Menu position="bottom-end" withinPortal>
                          <Menu.Target>
                            <ActionIcon variant="subtle" color="gray" aria-label={`Opciones de ${ownerName(owner)}`}>
                              <MoreHorizontal className="size-4" />
                            </ActionIcon>
                          </Menu.Target>
                          <Menu.Dropdown>
                            <Menu.Item leftSection={<Pencil className="size-4" />} onClick={() => setEditing(owner)}>
                              Editar nombre y zonas
                            </Menu.Item>
                            <Menu.Item
                              leftSection={<KeyRound className="size-4" />}
                              onClick={() => setAccess({ action: 'password-setup', owner })}
                            >
                              Mandar enlace para elegir contraseña
                            </Menu.Item>
                            {owner.twoFactorEnabled && (
                              <Menu.Item
                                leftSection={<ShieldOff className="size-4" />}
                                onClick={() => setAccess({ action: 'reset-two-factor', owner })}
                              >
                                Reiniciar verificación en dos pasos
                              </Menu.Item>
                            )}
                            <Menu.Divider />
                            <Menu.Item
                              color="red"
                              leftSection={<UserMinus className="size-4" />}
                              onClick={() => setDemoting(owner)}
                            >
                              Bajar a SuperAdmin
                            </Menu.Item>
                          </Menu.Dropdown>
                        </Menu>
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          </Paper>
        </section>

        {/* ── Zones ── */}
        <section className="flex flex-col gap-3">
          <Group justify="space-between" align="flex-end" gap="sm">
            <div>
              <Text component="h2" fz={15} fw={600}>
                Zonas
              </Text>
              <Text size="sm" c="dimmed">
                Una zona creada acá no tiene Owner hasta que se la asignes. Solo se borra una zona vacía.
              </Text>
            </div>
            <Button
              variant="default"
              onClick={() => setZoneDialog({ zone: null })}
              leftSection={<FolderPlus className="size-4" />}
            >
              Nueva zona
            </Button>
          </Group>

          <Paper withBorder radius="md" className="overflow-hidden">
            <Table.ScrollContainer minWidth={640}>
              <Table fz={13} verticalSpacing={8} highlightOnHover>
                <Table.Thead className="bg-secondary/40">
                  <Table.Tr className={HEAD_ROW}>
                    <Table.Th pl="md">Zona</Table.Th>
                    <Table.Th>Owners</Table.Th>
                    <Table.Th>Principales</Table.Th>
                    <Table.Th w={96} pr="md" />
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {zones.isLoading && (
                    <Table.Tr>
                      <Table.Td colSpan={4} px="md">
                        <Skeleton h={16} />
                      </Table.Td>
                    </Table.Tr>
                  )}
                  {zones.isError && (
                    <Table.Tr>
                      <Table.Td colSpan={4} p={0}>
                        <PanelState kind="error" title="No se pudieron cargar las zonas." bare />
                      </Table.Td>
                    </Table.Tr>
                  )}
                  {zones.data?.length === 0 && (
                    <Table.Tr>
                      <Table.Td colSpan={4} p={0}>
                        <PanelState kind="empty" title="Todavía no hay zonas." bare />
                      </Table.Td>
                    </Table.Tr>
                  )}
                  {zoneList.map(zone => (
                    <Table.Tr key={zone.id}>
                      <Table.Td pl="md">
                        <Text size="sm" fw={500} component="span">
                          {zone.name}
                        </Text>
                        {zone.code && (
                          <span className="ml-2 font-mono text-[11.5px] text-muted-foreground tabular-nums">
                            Triunfo {zone.code}
                          </span>
                        )}
                      </Table.Td>
                      <Table.Td>
                        {zone.owners.length > 0 ? (
                          zone.owners.map(ownerName).join(', ')
                        ) : (
                          <Text size="sm" c="dimmed" component="span">
                            Sin Owner
                          </Text>
                        )}
                      </Table.Td>
                      <Table.Td>
                        {zone.principals.length > 0 ? (
                          <Group gap={4}>
                            {zone.principals.map(principal => (
                              <PrincipalBadge
                                key={principal.id}
                                id={principal.id}
                                name={principal.name}
                                isActive={principal.isActive}
                              />
                            ))}
                          </Group>
                        ) : (
                          <Text size="xs" c="dimmed">
                            Vacía
                          </Text>
                        )}
                      </Table.Td>
                      <Table.Td pr="md">
                        <Group gap={4} justify="flex-end" wrap="nowrap">
                          <ActionIcon
                            variant="subtle"
                            color="gray"
                            aria-label={`Editar la zona ${zone.name}`}
                            onClick={() => setZoneDialog({ zone })}
                          >
                            <Pencil className="size-3.5" />
                          </ActionIcon>
                          <ActionIcon
                            variant="subtle"
                            color="red"
                            aria-label={`Borrar la zona ${zone.name}`}
                            disabled={zone.principals.length > 0}
                            title={
                              zone.principals.length > 0
                                ? 'Solo se borra una zona vacía: mové sus principales desde Organizaciones'
                                : undefined
                            }
                            onClick={() => setZoneToDelete(zone)}
                          >
                            <Trash2 className="size-3.5" />
                          </ActionIcon>
                        </Group>
                      </Table.Td>
                    </Table.Tr>
                  ))}
                  {unzoned.length > 0 && (
                    <Table.Tr>
                      <Table.Td pl="md">
                        <Text size="sm" fw={500} component="span">
                          Sin zona
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        {unzonedOwners.length > 0 ? (
                          `${unzonedOwners.map(ownerName).join(', ')} (su principal propio)`
                        ) : (
                          <Text size="sm" c="dimmed" component="span">
                            Ningún Owner
                          </Text>
                        )}
                      </Table.Td>
                      <Table.Td>
                        <Group gap={4}>
                          {unzoned.map(org => (
                            <PrincipalBadge key={org.id} id={org.id} name={org.name} isActive={org.isActive} />
                          ))}
                        </Group>
                      </Table.Td>
                      <Table.Td pr="md">
                        {/* Same height as the zone rows' buttons: the group is not edited or deleted here. */}
                        <div className="h-7" />
                      </Table.Td>
                    </Table.Tr>
                  )}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          </Paper>
        </section>
      </Stack>

      <NewOwnerDialog open={newOwnerOpen} onOpenChange={setNewOwnerOpen} zones={zoneList} />
      <EditOwnerDialog owner={editing} onOpenChange={open => !open && setEditing(null)} zones={zoneList} />

      <AccountAccessDialog
        scope="owner"
        action={access?.action ?? 'password-setup'}
        account={access?.owner ?? null}
        onClose={() => setAccess(null)}
      />

      <ConfirmActionDialog
        open={demoting !== null}
        onOpenChange={open => !open && setDemoting(null)}
        title={`¿Bajar a ${demoting ? ownerName(demoting) : ''} a SuperAdmin?`}
        confirmLabel="Bajar a SuperAdmin"
        destructive
        pending={ownerActions.demoteOwner.isPending}
        onConfirm={demote}
      >
        {demoting && (
          <p>
            Vuelve a ser SuperAdmin de {demoting.home.name} y deja de manejar sus zonas
            {demoting.zones.length > 0 ? ` (${demoting.zones.map(zone => zone.name).join(', ')})` : ''}. La cuenta no se
            borra.
          </p>
        )}
      </ConfirmActionDialog>

      <ZoneFormDialog
        open={zoneDialog !== null}
        onOpenChange={open => !open && setZoneDialog(null)}
        zone={zoneDialog?.zone ?? null}
        description={
          zoneDialog?.zone
            ? 'Cambiá el nombre o el código de Triunfo de la zona.'
            : 'Queda sin Owner hasta que se la asignes desde «Editar nombre y zonas».'
        }
        saving={zoneActions.createZone.isPending || zoneActions.updateZone.isPending}
        onSave={saveZone}
      />

      <ConfirmActionDialog
        open={zoneToDelete !== null}
        onOpenChange={open => !open && setZoneToDelete(null)}
        title={`¿Borrar la zona ${zoneToDelete?.name ?? ''}?`}
        confirmLabel="Borrar zona"
        destructive
        pending={zoneActions.removeZone.isPending}
        onConfirm={deleteZone}
      >
        <p>
          La zona está vacía.
          {zoneToDelete && zoneToDelete.owners.length > 0
            ? ` ${zoneToDelete.owners.map(ownerName).join(', ')} deja de tenerla.`
            : ''}
        </p>
      </ConfirmActionDialog>
    </PageContainer>
  )
}

/** A principal of a zone, as a link to its page; an inactive one is struck through. */
function PrincipalBadge({ id, name, isActive }: { id: number; name: string; isActive: boolean }) {
  return (
    <Badge
      component={Link}
      href={`/admin/organizaciones/${id}`}
      variant="light"
      color="gray"
      size="sm"
      radius="sm"
      tt="none"
      className={isActive ? 'cursor-pointer hover:underline' : 'cursor-pointer line-through opacity-70'}
    >
      {name}
    </Badge>
  )
}
