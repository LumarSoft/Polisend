'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Network, Plus, Search, ShieldCheck, Sparkles, Users } from 'lucide-react'
import { Button, Checkbox, Group, Modal, Tabs, Text, TextInput } from '@mantine/core'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import type { HierarchyPrincipal, NetworkUser, NetworkUserRole, NetworkUsersQuery } from '@/types/api/hierarchy'
import type { AccountAccessAction } from '../hooks/use-account-access'
import { useGuidedOnboarding, type GuidedPrincipal } from '../hooks/use-guided-onboarding'
import { useHierarchyPrincipals, useNetworkTree, useNetworkUsers } from '../hooks/use-hierarchy'
import { setUrlParams, useLinkedId, useUrlTab } from '../hooks/use-panel-link'
import { useProfile } from '../hooks/use-profile'
import { useRole } from '../hooks/use-role'
import { useShownView } from '../hooks/use-shown-view'
import { useSupport } from '../context/support-context'
import { NO_ZONE, zoneKeyOf } from '../lib/network'
import { USERS_GROUP_PARAM, USERS_NEW_PARAM, USERS_NEW_SUPERADMIN, USERS_PRINCIPAL_PARAM } from '../lib/network-links'
import {
  isManagedUser,
  isReadOnlyUser,
  matchesSearch,
  shownRole,
  userHeading,
  worksGroup,
  type UserHeading,
} from '../lib/network-users'
import { ROLES, roleLabel } from '../lib/roles'
import { AccountAccessDialog } from './account-access-dialog'
import { BranchOnboardingDialog } from './branch-onboarding-dialog'
import { EMPTY_NETWORK_FILTER, NetworkFilter, type NetworkListFilterValue } from './network-filter'
import { NetworkUsersTable } from './network-users-table'
import { Crossfade } from './crossfade'
import { PageContainer, PageHeader, PanelState } from './panel-ui'
import { PrincipalCodesBlock } from './principal-codes-block'
import { OptionSelect, type SelectOption } from './user-access-fields'
import { DeleteUserDialog } from './user-account-dialogs'
import { UserFormDialog } from './user-form-dialog'
import { TabsList } from './tabs-list'

const ALL = 'all'
const TABS = ['usuarios', 'productores'] as const

const ROLE_OPTIONS: SelectOption[] = [
  { value: ALL, label: 'Todos los roles' },
  { value: ROLES.superAdmin, label: roleLabel(ROLES.superAdmin) },
  { value: ROLES.admin, label: roleLabel(ROLES.admin) },
]

/** The second step of the accounts: all, the ones with it on, the ones without it. */
type TwoFactorFilter = typeof ALL | 'con' | 'sin'

const TWO_FACTOR_OPTIONS: Array<{ value: TwoFactorFilter; label: string }> = [
  { value: ALL, label: 'Todos' },
  { value: 'con', label: 'Con dos pasos' },
  { value: 'sin', label: 'Sin dos pasos' },
]

/**
 * By zone, heading (the principal, or the groups of a zone's productores), role (SuperAdmin first) and name: the table
 * groups each principal's accounts together.
 */
function sortByPrincipal(
  users: NetworkUser[] | undefined,
  headingOf: (user: NetworkUser) => UserHeading,
): NetworkUser[] | undefined {
  const order = (user: NetworkUser) => (shownRole(user) === ROLES.superAdmin ? 0 : 1)
  return users
    ?.slice()
    .sort(
      (a, b) =>
        (a.zone?.name ?? '\uffff').localeCompare(b.zone?.name ?? '\uffff', 'es') ||
        headingOf(a).name.localeCompare(headingOf(b).name, 'es') ||
        headingOf(a).key.localeCompare(headingOf(b).key) ||
        order(a) - order(b) ||
        (a.name ?? a.email).localeCompare(b.name ?? b.email, 'es'),
    )
}

/** An Admin manages nobody: the API refuses /hierarchy/users to it. */
function Restricted() {
  return (
    <PageContainer width="narrow" className="py-16">
      <PanelState
        kind="empty"
        icon={ShieldCheck}
        title="Acceso restringido"
        hint="Los usuarios y sus códigos los gestionan el SuperAdmin de tu principal o su Owner."
      />
    </PageContainer>
  )
}

/** The Owner picks where "Alta guiada de productor" works when no principal is filtered. */
function GuidedPrincipalPicker({
  open,
  onOpenChange,
  principals,
  onPick,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  principals: HierarchyPrincipal[]
  onPick: (principal: GuidedPrincipal) => void
}) {
  const [chosen, setChosen] = useState<number | null>(null)
  const principal = principals.find(p => p.id === chosen) ?? null
  return (
    <Modal
      opened={open}
      onClose={() => onOpenChange(false)}
      centered
      size={440}
      title={<Text fw={600}>Alta guiada de productor</Text>}
    >
      <Text size="sm" c="dimmed" mb="md">
        ¿En qué principal? Pasa a ser tu principal activo, porque el alta conecta su número de WhatsApp.
      </Text>
      <OptionSelect
        label="Principal"
        placeholder="Elegí un principal"
        value={chosen === null ? null : String(chosen)}
        options={principals.map(p => ({ value: String(p.id), label: p.name, hint: p.zoneName ?? undefined }))}
        onChange={raw => setChosen(Number(raw))}
        className="w-full"
      />
      <Group justify="flex-end" gap="xs" mt="lg">
        <Button type="button" variant="default" onClick={() => onOpenChange(false)}>
          Cancelar
        </Button>
        <Button
          type="button"
          disabled={!principal}
          onClick={() => {
            if (!principal) return
            onOpenChange(false)
            onPick({ id: principal.id, name: principal.name })
          }}
        >
          Empezar
        </Button>
      </Group>
    </Modal>
  )
}

/** Client-side narrowing the API does not do: "Mi principal"/"Sin zona", and who sees one productor. */
function narrowUsers(
  users: NetworkUser[] | undefined,
  filter: NetworkListFilterValue,
  principals: HierarchyPrincipal[],
): NetworkUser[] | undefined {
  if (!users) return users
  let rows = users
  if (filter.zoneKey === NO_ZONE && filter.principalId === null) {
    const ids = new Set(principals.filter(p => zoneKeyOf(p) === NO_ZONE).map(p => p.id))
    rows = rows.filter(user => ids.has(user.principal.id))
  }
  // A zone's principal is one group of the principal that holds the zone's productores (or its «Sin clasificar»).
  const holder = principals.find(p => p.id === filter.principalId && p.groupsAsPrincipals)
  if (holder) rows = rows.filter(user => worksGroup(user, holder, filter.groupId ?? null))
  const codeId = filter.producerCodeId
  if (codeId !== null) {
    rows = rows.filter(user => shownRole(user) === ROLES.superAdmin || user.codes.some(code => code.id === codeId))
  }
  return rows
}

function UsersScreen() {
  const { isDeveloper, isOwner, isSuperAdmin } = useRole()
  const support = useSupport()
  const { data: profile } = useProfile()
  const guided = useGuidedOnboarding()
  const [tab, setTab] = useUrlTab(TABS, 'usuarios')

  const [filter, setFilter] = useState<NetworkListFilterValue>(EMPTY_NETWORK_FILTER)
  const [role, setRole] = useState<NetworkUserRole | null>(null)
  const [twoFactor, setTwoFactor] = useState<TwoFactorFilter>(ALL)
  // The Owner's read-only rows (Lumarsoft, the other Owners of its zones) only on request: they are not its network.
  const [showReadOnly, setShowReadOnly] = useState(false)
  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim(), 300)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<NetworkUser | null>(null)
  /** The role "Nuevo usuario" starts with when a link asked for one (`&nuevo=superadmin`). */
  const [linkedRole, setLinkedRole] = useState<NetworkUserRole | undefined>(undefined)
  const params = useSearchParams()
  // `?principal=<id>` (Mi red's "Ver usuarios", an organization's detail) preselects the principal, and `&grupo=<id>`
  // one of its groups (a zone's principal); with `&nuevo=superadmin` (Mi red's «Sin SuperAdmin · crear uno») it also
  // opens "Nuevo usuario" as its SuperAdmin.
  const clearPrincipalLink = useLinkedId(USERS_PRINCIPAL_PARAM, id => {
    const groupId = Number(params.get(USERS_GROUP_PARAM))
    setFilter({ zoneKey: null, principalId: id, groupId: groupId > 0 ? groupId : null, producerCodeId: null })
    if (params.get(USERS_NEW_PARAM) === USERS_NEW_SUPERADMIN) {
      setEditing(null)
      setLinkedRole(ROLES.superAdmin)
      setFormOpen(true)
    }
  })
  const changeFilter = (next: NetworkListFilterValue) => {
    setFilter(next)
    clearPrincipalLink()
    if (params.get(USERS_GROUP_PARAM)) setUrlParams({ [USERS_GROUP_PARAM]: null })
  }

  const filtered = filter.zoneKey !== null || filter.principalId !== null || filter.producerCodeId !== null
  // An Owner's read-only rows (Lumarsoft, the other Owners of its zones) have no principal, zone, codes or managed
  // role: they show only with no filter but the search, and only then does the panel ask the API for them.
  const withReadOnly = isOwner && showReadOnly && !filtered && !role

  const { data: principals = [] } = useHierarchyPrincipals()
  const query: NetworkUsersQuery = {
    ...(typeof filter.zoneKey === 'number' && filter.principalId === null ? { zoneId: filter.zoneKey } : {}),
    ...(filter.principalId !== null ? { producerId: filter.principalId } : {}),
    ...(search ? { q: search } : {}),
    ...(withReadOnly ? { includeReadOnly: true } : {}),
  }
  const usersQuery = useNetworkUsers(query)
  // The answer comes narrowed by the API and is narrowed again here: the rows on screen keep the filters they came with.
  const shown = useShownView({ filter, role, twoFactor, withReadOnly }, usersQuery.isPlaceholderData)
  const headingOf = (user: NetworkUser) =>
    userHeading(
      user,
      principals.find(p => p.id === user.principal.id),
    )
  const users = sortByPrincipal(
    narrowUsers(usersQuery.data?.filter(isManagedUser), shown.view.filter, principals)?.filter(
      user =>
        // By the role shown: a zone's SuperAdmin of groups is an Admin for the API, so the role is filtered here.
        (!shown.view.role || shownRole(user) === shown.view.role) &&
        (shown.view.twoFactor === ALL || user.twoFactorEnabled === (shown.view.twoFactor === 'con')),
    ),
    headingOf,
  )
  // The SuperAdmin's own principal: its name, its codes (filter and "Productores").
  const tree = useNetworkTree(isSuperAdmin)
  const ownPrincipal = isSuperAdmin ? (principals.find(p => p.isHome) ?? principals[0] ?? null) : null

  const [deleteTarget, setDeleteTarget] = useState<NetworkUser | null>(null)
  const [access, setAccess] = useState<{ action: AccountAccessAction; user: NetworkUser } | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)

  const emptyText =
    filtered || role || search || twoFactor !== ALL
      ? 'Ningún usuario coincide con los filtros.'
      : 'Todavía no hay usuarios.'
  const readOnlyUsers = shown.view.withReadOnly
    ? (usersQuery.data ?? []).filter(isReadOnlyUser).filter(user => matchesSearch(user, search))
    : []

  const openCreate = () => {
    setEditing(null)
    setLinkedRole(undefined)
    setFormOpen(true)
  }

  const changeFormOpen = (open: boolean) => {
    setFormOpen(open)
    if (!open && linkedRole) {
      setLinkedRole(undefined)
      setUrlParams({ [USERS_NEW_PARAM]: null })
    }
  }

  const startGuided = () => {
    if (ownPrincipal) {
      guided.start({ id: ownPrincipal.id, name: ownPrincipal.name })
      return
    }
    const filteredPrincipal = principals.find(p => p.id === filter.principalId)
    if (filteredPrincipal) guided.start({ id: filteredPrincipal.id, name: filteredPrincipal.name })
    else setPickerOpen(true)
  }

  const subtitle = isDeveloper
    ? 'Los SuperAdmin y Admin de todos los principales. Polisend los invita por correo y nunca elige ni ve sus contraseñas; cada cambio le llega como aviso a su principal.'
    : isOwner
      ? 'Los SuperAdmin y Admin de los principales de tu red, agrupados por principal. Las cuentas de Lumarsoft y de los otros Owner de tus zonas se ven con la casilla de abajo, de solo lectura.'
      : `Los SuperAdmin y Admin de ${ownPrincipal?.name ?? 'tu principal'}.`

  return (
    <PageContainer>
      <PageHeader
        title="Usuarios"
        icon={Users}
        description={subtitle}
        actions={
          <>
            {isDeveloper && (
              <Button
                component={Link}
                href="/admin/owners"
                variant="default"
                leftSection={<Network className="size-4" />}
              >
                Owners y zonas
              </Button>
            )}
            {(isOwner || isSuperAdmin) && (
              <Button variant="default" onClick={startGuided} leftSection={<Sparkles className="size-4" />}>
                Alta guiada de productor
              </Button>
            )}
            <Button onClick={openCreate} leftSection={<Plus className="size-4" />}>
              Nuevo usuario
            </Button>
          </>
        }
      />

      {isSuperAdmin && (
        <Tabs value={tab} onChange={value => value && setTab(value as (typeof TABS)[number])} mb="md">
          <TabsList>
            <Tabs.Tab value="usuarios">Usuarios</Tabs.Tab>
            <Tabs.Tab value="productores">Productores</Tabs.Tab>
          </TabsList>
        </Tabs>
      )}

      <Crossfade swapKey={isSuperAdmin ? tab : 'usuarios'}>
        {isSuperAdmin && tab === 'productores' ? (
          <div className="flex flex-col gap-4">
            <Text size="sm" c="dimmed" maw={576}>
              Los códigos de Triunfo de {ownPrincipal?.name ?? 'tu principal'}. Los SuperAdmin ven todos; cada Admin ve
              los que le marques en Usuarios.
            </Text>
            <Crossfade swapKey={tree.data?.home ? 'ready' : tree.isLoading ? 'loading' : 'error'}>
              {tree.data?.home ? (
                <PrincipalCodesBlock
                  principalId={tree.data.home.id}
                  codes={tree.data.home.codes}
                  groups={tree.data.home.groups}
                />
              ) : tree.isLoading ? (
                <PanelState kind="loading" skeleton="rows" title="Cargando códigos…" />
              ) : (
                <PanelState kind="error" title="No se pudieron cargar los códigos." />
              )}
            </Crossfade>
          </div>
        ) : (
          <>
            <Group gap="xs" mb="md">
              {isSuperAdmin ? (
                <OptionSelect
                  inline
                  label="Productor"
                  placeholder="Todos los productores"
                  value={filter.producerCodeId === null ? ALL : String(filter.producerCodeId)}
                  options={[
                    { value: ALL, label: 'Todos los productores' },
                    ...(ownPrincipal?.codes ?? []).map(code => ({
                      value: String(code.id),
                      label: code.code,
                      hint: code.holderName ?? undefined,
                    })),
                  ]}
                  onChange={raw => changeFilter({ ...filter, producerCodeId: raw === ALL ? null : Number(raw) })}
                  className="w-64"
                />
              ) : (
                <NetworkFilter mode="network" value={filter} onChange={changeFilter} expandGroups />
              )}
              <OptionSelect
                inline
                label="Rol"
                placeholder="Todos los roles"
                value={role ?? ALL}
                options={ROLE_OPTIONS}
                onChange={raw => setRole(raw === ALL ? null : (raw as NetworkUserRole))}
                className="w-48"
              />
              <OptionSelect
                inline
                label="Dos pasos"
                placeholder="Todos"
                value={twoFactor}
                options={TWO_FACTOR_OPTIONS}
                onChange={raw => setTwoFactor(raw as TwoFactorFilter)}
                className="w-52"
              />
              <TextInput
                size="sm"
                placeholder="Buscar nombre o correo…"
                leftSection={<Search className="size-4" />}
                value={searchInput}
                onChange={e => setSearchInput(e.target.value)}
                className="min-w-48 flex-1"
              />
            </Group>

            {isOwner && (
              <Checkbox
                size="xs"
                mb="sm"
                checked={showReadOnly}
                onChange={event => setShowReadOnly(event.currentTarget.checked)}
                label="Mostrar también las cuentas de Lumarsoft y de los otros Owner de tus zonas"
                classNames={{ label: 'text-[13px] text-ink-3' }}
              />
            )}

            <NetworkUsersTable
              users={users}
              viewKey={shown.key}
              isStale={usersQuery.isPlaceholderData}
              isLoading={usersQuery.isLoading}
              isError={usersQuery.isError}
              selfId={profile?.id ?? null}
              readOnlyUsers={readOnlyUsers}
              showPrincipal={!isSuperAdmin}
              headingOf={headingOf}
              emptyText={emptyText}
              onEdit={user => {
                setEditing(user)
                setFormOpen(true)
              }}
              onSendPasswordLink={user => setAccess({ action: 'password-setup', user })}
              onResetTwoFactor={user => setAccess({ action: 'reset-two-factor', user })}
              onDelete={setDeleteTarget}
              onSupport={isOwner ? support.enter : undefined}
            />
          </>
        )}
      </Crossfade>

      <UserFormDialog
        user={editing}
        open={formOpen}
        onOpenChange={changeFormOpen}
        defaultPrincipalId={filter.principalId}
        defaultZoneKey={filter.zoneKey}
        defaultRole={linkedRole}
        onEditCodes={isSuperAdmin ? () => setTab('productores') : undefined}
      />
      <DeleteUserDialog user={deleteTarget} onClose={() => setDeleteTarget(null)} />
      <AccountAccessDialog
        scope="network"
        action={access?.action ?? 'password-setup'}
        account={access?.user ?? null}
        onClose={() => setAccess(null)}
      />
      {isOwner && (
        <GuidedPrincipalPicker
          key={pickerOpen ? 'open' : 'closed'}
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          principals={principals}
          onPick={guided.start}
        />
      )}
      <BranchOnboardingDialog
        principal={guided.target}
        open={guided.open}
        onOpenChange={open => !open && guided.close()}
      />
    </PageContainer>
  )
}

/**
 * Usuarios (plan §6.3): one screen for the Developer, the Owner and the SuperAdmin against `/hierarchy/users`, with
 * every principal the caller reaches (not only the active one). Owners are never listed or created here.
 */
export function UsersView() {
  const { isDeveloper, isOwner, isSuperAdmin, isLoading } = useRole()
  if (isLoading) return null
  if (!isDeveloper && !isOwner && !isSuperAdmin) return <Restricted />
  return <UsersScreen />
}
