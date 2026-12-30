'use client'

import { Fragment, type ReactNode } from 'react'
import { Ellipsis, LifeBuoy, Lock, Send, ShieldOff, SquarePen, Trash2, UserPlus } from 'lucide-react'
import { ActionIcon, Avatar, Badge, Menu, Paper, Table, Text } from '@mantine/core'
import type { NetworkUser, ReadOnlyNetworkUser } from '@/types/api/hierarchy'
import { formatJoinDate, shownRole, type UserHeading } from '../lib/network-users'
import { ROLES, roleLabel } from '../lib/roles'
import { TwoFactorBadge } from './account-access-dialog'
import { Crossfade } from './crossfade'
import { PanelState } from './panel-ui'

const SHOWN_CODES = 3

interface NetworkUsersTableProps {
  users: NetworkUser[] | undefined
  /** Which filters the rows belong to: they fade when it changes. */
  viewKey: string
  /** The rows are the previous filters' while the new ones load. */
  isStale: boolean
  isLoading: boolean
  isError: boolean
  /** The signed-in account: "Vos", and no delete or 2FA reset on it. */
  selfId: number | null
  /** An Owner's read-only rows (Lumarsoft, the other Owners of its zones): after the others, with no actions. */
  readOnlyUsers?: ReadOnlyNetworkUser[]
  /** Principal and Zona columns: hidden for a SuperAdmin (every row is of its principal). */
  showPrincipal: boolean
  /** The heading a row goes under: its principal, or the groups of a zone's productores. */
  headingOf?: (user: NetworkUser) => UserHeading
  emptyText: string
  onEdit: (user: NetworkUser) => void
  onSendPasswordLink: (user: NetworkUser) => void
  onResetTwoFactor: (user: NetworkUser) => void
  onDelete: (user: NetworkUser) => void
  /** The Owner's «Entrar a dar soporte»: inside this user's panel, with its functions. Absent for every other role. */
  onSupport?: (user: NetworkUser) => void
}

function CodesCell({ user }: { user: NetworkUser }) {
  if (user.groups?.length) {
    return (
      <Text size="xs" className="text-ink-3">
        Los de sus principales
      </Text>
    )
  }
  if (user.role === ROLES.superAdmin) {
    return (
      <Text size="xs" className="text-ink-3">
        Todos los del principal
      </Text>
    )
  }
  if (user.codes.length === 0) {
    return (
      <Text size="xs" c="red">
        Sin códigos
      </Text>
    )
  }
  const extra = user.codes.length - SHOWN_CODES
  return (
    <div className="flex flex-wrap items-center gap-1">
      {user.codes.slice(0, SHOWN_CODES).map(code => (
        <Badge
          key={code.id}
          title={code.holderName ?? undefined}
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
      {extra > 0 && (
        <span
          title={user.codes
            .slice(SHOWN_CODES)
            .map(code => code.code)
            .join(', ')}
          className="px-1 font-mono text-[11.5px] text-muted-foreground tabular-nums"
        >
          +{extra}
        </span>
      )}
    </div>
  )
}

function UserCell({ user, isSelf = false }: { user: NetworkUser | ReadOnlyNetworkUser; isSelf?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <Avatar size={32} radius="xl" variant="light" color={user.readOnly ? 'gray' : 'violet'}>
        <span className="text-[11px] font-semibold">{(user.name || user.email).slice(0, 2).toUpperCase()}</span>
      </Avatar>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <Text size="sm" fw={500} truncate>
            {user.name || user.email}
          </Text>
          {isSelf && (
            <Badge variant="light" color="violet" size="xs" radius="sm">
              Vos
            </Badge>
          )}
          {typeof user.twoFactorEnabled === 'boolean' && <TwoFactorBadge enabled={user.twoFactorEnabled} />}
        </div>
        {user.name && (
          <Text size="xs" c="dimmed" truncate>
            {user.email}
          </Text>
        )}
      </div>
    </div>
  )
}

/**
 * A row nobody may edit: the API's `label` as its role ("Lumarsoft · Developer", "Owner · <shared zones>", …), "—" where a
 * managed account has a principal, a zone or codes, and no menu.
 */
function ReadOnlyRow({ user }: { user: ReadOnlyNetworkUser }) {
  const none = <span className="text-muted-foreground">—</span>
  return (
    <Table.Tr className="bg-secondary/25">
      <Table.Td pl="md">
        <UserCell user={user} />
      </Table.Td>
      <Table.Td>
        <Badge
          variant="default"
          size="sm"
          radius="sm"
          tt="none"
          fw={400}
          h="auto"
          maw={240}
          py={2}
          classNames={{ label: 'whitespace-normal text-left text-ink-3' }}
        >
          {user.label || roleLabel(user.role)}
        </Badge>
      </Table.Td>
      <Table.Td className="hidden md:table-cell fold:hidden">{none}</Table.Td>
      <Table.Td className="hidden font-mono whitespace-nowrap text-muted-foreground tabular-nums sm:table-cell fold:hidden">
        {user.createdAt ? formatJoinDate(user.createdAt) : '—'}
      </Table.Td>
      <Table.Td pr="md">
        <div className="flex justify-end" title="Solo lectura: nadie puede editar esta cuenta desde Usuarios">
          <Lock className="size-4 text-faint" />
          <span className="sr-only">Solo lectura</span>
        </div>
      </Table.Td>
    </Table.Tr>
  )
}

/** A message across the whole table: loading, error or empty. */
function StateRow({ columns, children }: { columns: number; children: ReactNode }) {
  return (
    <Table.Tr className="hover:bg-transparent">
      <Table.Td colSpan={columns} p={0}>
        {children}
      </Table.Td>
    </Table.Tr>
  )
}

/**
 * The SuperAdmins and Admins of every principal the caller reaches (plan §6.3); then the read-only rows: for an Owner,
 * Lumarsoft and the other Owners of its zones; for a SuperAdmin too, the platform's partner working in its organization.
 */
export function NetworkUsersTable({
  users,
  viewKey,
  isStale,
  isLoading,
  isError,
  selfId,
  readOnlyUsers = [],
  showPrincipal,
  headingOf = user => ({ key: `p${user.principal.id}`, name: user.principal.name }),
  emptyText,
  onEdit,
  onSendPasswordLink,
  onResetTwoFactor,
  onDelete,
  onSupport,
}: NetworkUsersTableProps) {
  // Across principals the rows come grouped by principal (users-view sorts them): a heading per principal instead of
  // a Principal and a Zona column on every row.
  const columns = 5

  return (
    <Paper withBorder radius="md" className="overflow-hidden">
      <Crossfade swapKey={users ? (users.length === 0 ? 'empty' : 'ready') : isError ? 'error' : 'loading'}>
        <Crossfade swapKey={viewKey}>
          <div className="table-fold overflow-x-auto [--fold-columns:minmax(0,1fr)_auto_auto]">
            <Table fz={13} verticalSpacing={8} horizontalSpacing="xs" highlightOnHover>
              <Table.Thead className="bg-secondary/40">
                <Table.Tr className="text-[11px] tracking-wide whitespace-nowrap text-muted-foreground uppercase [&>th]:font-medium">
                  <Table.Th pl="md">Usuario</Table.Th>
                  <Table.Th>Rol</Table.Th>
                  <Table.Th className="hidden md:table-cell">Códigos</Table.Th>
                  <Table.Th className="hidden sm:table-cell">Alta</Table.Th>
                  <Table.Th w={48} pr="md" />
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody className={isStale ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
                {isLoading && !users && (
                  <StateRow columns={columns}>
                    <PanelState kind="loading" skeleton="rows" title="Cargando usuarios…" />
                  </StateRow>
                )}

                {isError && !users && (
                  <StateRow columns={columns}>
                    <PanelState kind="error" bare title="No se pudieron cargar los usuarios." />
                  </StateRow>
                )}

                {users && users.length === 0 && (
                  <StateRow columns={columns}>
                    <PanelState kind="empty" bare icon={UserPlus} title={emptyText} />
                  </StateRow>
                )}

                {users?.map((user, index) => {
                  const isSelf = user.id === selfId
                  const heading = headingOf(user)
                  const previous = users[index - 1]
                  const firstOfPrincipal = showPrincipal && (!previous || headingOf(previous).key !== heading.key)
                  const ofPrincipal = firstOfPrincipal ? users.filter(u => headingOf(u).key === heading.key).length : 0
                  return (
                    <Fragment key={user.id}>
                      {firstOfPrincipal && (
                        <Table.Tr className="bg-secondary/40 hover:bg-secondary/40">
                          <Table.Td colSpan={columns} pl="md" py={6}>
                            <Text span size="sm" fw={600}>
                              {heading.name}
                            </Text>
                            <Text span size="xs" c="dimmed" ml={8}>
                              {user.zone?.name ?? 'Sin zona'} ·{' '}
                              <span className="font-mono tabular-nums">{ofPrincipal}</span>{' '}
                              {ofPrincipal === 1 ? 'usuario' : 'usuarios'}
                            </Text>
                          </Table.Td>
                        </Table.Tr>
                      )}
                      <Table.Tr>
                        <Table.Td pl="md">
                          <UserCell user={user} isSelf={isSelf} />
                        </Table.Td>
                        <Table.Td>
                          <Badge variant="light" color="gray" size="sm" radius="sm">
                            {roleLabel(shownRole(user))}
                          </Badge>
                        </Table.Td>
                        <Table.Td className="hidden md:table-cell fold:order-1 fold:col-span-3 fold:[--fold-indent:41px]">
                          <CodesCell user={user} />
                        </Table.Td>
                        <Table.Td className="hidden font-mono whitespace-nowrap text-muted-foreground tabular-nums sm:table-cell fold:hidden">
                          {formatJoinDate(user.createdAt)}
                        </Table.Td>
                        <Table.Td pr="md">
                          <div className="flex justify-end">
                            <Menu position="bottom-end" width={288} withinPortal>
                              <Menu.Target>
                                <ActionIcon variant="subtle" color="gray" aria-label="Acciones">
                                  <Ellipsis className="size-4" />
                                </ActionIcon>
                              </Menu.Target>
                              <Menu.Dropdown>
                                {onSupport && !isSelf && (
                                  <>
                                    <Menu.Item
                                      leftSection={<LifeBuoy className="size-4" />}
                                      onClick={() => onSupport(user)}
                                    >
                                      Entrar a dar soporte
                                    </Menu.Item>
                                    <Menu.Divider />
                                  </>
                                )}
                                <Menu.Item leftSection={<SquarePen className="size-4" />} onClick={() => onEdit(user)}>
                                  Editar
                                </Menu.Item>
                                <Menu.Item
                                  leftSection={<Send className="size-4" />}
                                  onClick={() => onSendPasswordLink(user)}
                                >
                                  Mandar enlace para elegir contraseña
                                </Menu.Item>
                                {user.twoFactorEnabled && !isSelf && (
                                  <Menu.Item
                                    leftSection={<ShieldOff className="size-4" />}
                                    onClick={() => onResetTwoFactor(user)}
                                  >
                                    Reiniciar verificación en dos pasos
                                  </Menu.Item>
                                )}
                                <Menu.Divider />
                                <Menu.Item
                                  color="red"
                                  disabled={isSelf}
                                  leftSection={<Trash2 className="size-4" />}
                                  onClick={() => onDelete(user)}
                                >
                                  Eliminar
                                </Menu.Item>
                              </Menu.Dropdown>
                            </Menu>
                          </div>
                        </Table.Td>
                      </Table.Tr>
                    </Fragment>
                  )
                })}

                {users && readOnlyUsers.length > 0 && (
                  <>
                    <Table.Tr className="hover:bg-transparent">
                      <Table.Td colSpan={columns} pl="md" pt="md" pb={6}>
                        <Text fz={11} tt="uppercase" lts="0.12em" className="text-faint">
                          Solo lectura
                        </Text>
                      </Table.Td>
                    </Table.Tr>
                    {readOnlyUsers.map(user => (
                      <ReadOnlyRow key={`read-only-${user.id}`} user={user} />
                    ))}
                  </>
                )}
              </Table.Tbody>
            </Table>
          </div>
        </Crossfade>
      </Crossfade>
    </Paper>
  )
}
