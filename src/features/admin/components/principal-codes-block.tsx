'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import {
  Check,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  FolderPlus,
  GripVertical,
  LogIn,
  Merge,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { ActionIcon, Badge, Button, Group, Paper, Select, Table, Text, TextInput, UnstyledButton } from '@mantine/core'
import type { CodeGroup, NetworkTreeCode } from '@/types/api/hierarchy'
import { usePrincipalCodeActions } from '../hooks/use-hierarchy'
import { isHiddenCode, useShowHiddenCodes, visibleCodes } from '../hooks/use-hidden-codes'
import { apiErrorMessage } from '../lib/api-error-message'
import { CODE_HINT, isValidCode } from '../lib/producer-code'

const HEAD_ROW = 'text-[11px] tracking-wide whitespace-nowrap text-muted-foreground uppercase [&>th]:font-medium'

/** «Sin grupo» in a code's group selector (a Mantine option needs a non-empty value). */
const NO_GROUP = 'none'

export interface PrincipalCodesBlockProps {
  /** The principal whose codes these are. */
  principalId: number
  /** Its codes as `GET /hierarchy/tree` lists them (inactive ones too, each with the Admins who see it). */
  codes: NetworkTreeCode[]
  /** Its code groups (`GET /hierarchy/tree`); none = a flat list. */
  groups?: CodeGroup[]
  /** Shows only this code (the Productor filter); null = all. */
  onlyCodeId?: number | null
  /** The Developer moves the master mark; nobody else may. */
  canSetMaster?: boolean
  /**
   * Mi red, for a principal that holds a zone's productores: each group is one of the zone's principals (or an
   * independent productor), with «Entrar»; the codes still without one are «Sin clasificar».
   */
  asPrincipals?: boolean
  /** Works on that group as the acting principal (asPrincipals). */
  onEnterGroup?: (groupId: number) => void
  /** Only this group (the Principal filter chose it, or its card in Mi red), opened; no new group or code here. */
  onlyGroupId?: number | null
  /** Groups shown elsewhere (Mi red's cards of the zone's principals with users): left out of the list. */
  hiddenGroupIds?: readonly number[]
}

/**
 * The productores of a principal (plan §6.2/§6.3): each code with its holder, whether it is active and the Admins who
 * see it ("sin usuario" if none), plus creating a code, editing its holder and switching it on or off. Everything goes
 * through the single code endpoint (`/hierarchy/principals/:id/codes`), so it works the same for the Developer, the
 * Owner and the SuperAdmin. Used by "Mi red" and by Usuarios' "Productores" tab.
 *
 * A principal with hundreds of codes (a zone's) orders them in groups (18/11/2026): one per Triunfo organizer to begin
 * with, then whatever the Owner makes of them. A code is dragged onto a group (or "Sin grupo"), or moved with its
 * "Grupo" selector; groups are created, renamed and deleted here.
 */
export function PrincipalCodesBlock({
  principalId,
  codes,
  groups = [],
  onlyCodeId = null,
  canSetMaster = false,
  asPrincipals = false,
  onEnterGroup,
  onlyGroupId = null,
  hiddenGroupIds = [],
}: PrincipalCodesBlockProps) {
  const [showHidden] = useShowHiddenCodes()
  const [search, setSearch] = useState('')
  // Inactive and Triunfo-blocked codes only with the preference on (Configuración › Cuenta), or when filtered to one.
  const shown = onlyCodeId === null ? visibleCodes(codes, showHidden) : codes.filter(code => code.id === onlyCodeId)
  const hidden = onlyCodeId === null && !showHidden ? codes.filter(isHiddenCode).length : 0
  const term = search.trim().toLowerCase()
  const visible = term
    ? shown.filter(
        code => code.code.toLowerCase().includes(term) || (code.holderName ?? '').toLowerCase().includes(term),
      )
    : shown
  const grouped = onlyCodeId === null && (asPrincipals || groups.length > 0 || codes.length > 20)
  const shownGroups =
    onlyGroupId === null
      ? groups.filter(group => !hiddenGroupIds.includes(group.id))
      : groups.filter(group => group.id === onlyGroupId)

  return (
    <div className="flex flex-col gap-3">
      {grouped && (
        <Group gap="xs">
          <TextInput
            aria-label="Buscar código o titular"
            value={search}
            onChange={event => setSearch(event.currentTarget.value)}
            placeholder="Buscar código o titular"
            leftSection={<Search className="size-3.5" />}
            w={256}
          />
          {onlyGroupId === null && <NewGroupForm principalId={principalId} />}
        </Group>
      )}
      {grouped ? (
        <div className="flex flex-col gap-2">
          {shownGroups.map(group => (
            <GroupSection
              key={group.id}
              principalId={principalId}
              group={group}
              groups={groups}
              codes={visible.filter(code => code.groupId === group.id)}
              searching={term.length > 0}
              canSetMaster={canSetMaster}
              asPrincipal={asPrincipals}
              onEnter={onEnterGroup ? () => onEnterGroup(group.id) : undefined}
              startOpen={onlyGroupId !== null}
            />
          ))}
          {onlyGroupId === null && (
            <GroupSection
              principalId={principalId}
              group={null}
              groups={groups}
              codes={visible.filter(code => !groups.some(group => group.id === code.groupId))}
              searching={term.length > 0}
              canSetMaster={canSetMaster}
              asPrincipal={asPrincipals}
              startOpen={groups.length === 0}
            />
          )}
        </div>
      ) : (
        <CodesTable
          principalId={principalId}
          codes={visible}
          groups={groups}
          canSetMaster={canSetMaster}
          empty={
            hidden > 0 ? 'Todos sus códigos están inactivos o bloqueados.' : 'Este principal todavía no tiene códigos.'
          }
        />
      )}
      {hidden > 0 && (
        <Text size="xs" c="dimmed">
          {hidden === 1 ? 'Hay 1 código inactivo o bloqueado' : `Hay ${hidden} códigos inactivos o bloqueados`} que no
          se muestran. Para verlos, activá «Mostrar códigos inactivos y bloqueados» en{' '}
          <Link href="/admin/configuracion" className="font-medium text-ember-2 underline-offset-2 hover:underline">
            Configuración › Cuenta
          </Link>
          .
        </Text>
      )}
      {onlyCodeId === null && onlyGroupId === null && <NewCodeForm principalId={principalId} />}
    </div>
  )
}

/** The data a dragged code row carries. */
const DRAG_TYPE = 'application/x-polisend-code'

/** Moves a code to a group (null = "Sin grupo"), with its toast. */
function useMoveCode(principalId: number) {
  const { updateCode } = usePrincipalCodeActions()
  return (codeId: number, group: CodeGroup | null) =>
    updateCode.mutate(
      { principalId, codeId, data: { groupId: group?.id ?? null } },
      {
        onSuccess: moved =>
          toast.success(group ? `${moved.code} pasó a «${group.name}»` : `${moved.code} quedó sin grupo`),
        onError: error => toast.error(apiErrorMessage(error, 'No se pudo mover el código.')),
      },
    )
}

/** A group (or "Sin grupo") that opens and closes, takes dropped codes, and is renamed or deleted from its header. */
function GroupSection({
  principalId,
  group,
  groups,
  codes,
  searching,
  canSetMaster,
  startOpen = false,
  asPrincipal = false,
  onEnter,
}: {
  principalId: number
  group: CodeGroup | null
  groups: CodeGroup[]
  codes: NetworkTreeCode[]
  searching: boolean
  canSetMaster: boolean
  startOpen?: boolean
  /** One of a zone's principals (or an independent productor), not a folder of a principal. */
  asPrincipal?: boolean
  onEnter?: () => void
}) {
  const { renameGroup, removeGroup, mergeGroup } = usePrincipalCodeActions()
  const [merging, setMerging] = useState(false)
  const move = useMoveCode(principalId)
  const [open, setOpen] = useState(startOpen)
  const [over, setOver] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [name, setName] = useState(group?.name ?? '')
  // A search shows only the groups with matches, opened.
  if (searching && codes.length === 0) return null
  const expanded = open || searching
  const Chevron = expanded ? ChevronDown : ChevronRight

  const rename = (event: FormEvent) => {
    event.preventDefault()
    if (!group || !name.trim()) return
    renameGroup.mutate(
      { principalId, groupId: group.id, name: name.trim() },
      {
        onSuccess: () => {
          toast.success('Grupo renombrado')
          setRenaming(false)
        },
        onError: error => toast.error(apiErrorMessage(error, 'No se pudo renombrar el grupo.')),
      },
    )
  }

  const merge = (intoGroupId: number) => {
    const into = groups.find(other => other.id === intoGroupId)
    if (!group || !into) return
    const what = asPrincipal ? 'principal' : 'grupo'
    if (
      !window.confirm(
        `¿Fusionar «${group.name}» en «${into.name}»? Sus ${codes.length} códigos pasan a «${into.name}».`,
      )
    ) {
      return
    }
    mergeGroup.mutate(
      { principalId, groupId: group.id, intoGroupId },
      {
        onSuccess: () => {
          toast.success(`«${group.name}» quedó dentro de «${into.name}»`)
          setMerging(false)
        },
        onError: error => toast.error(apiErrorMessage(error, `No se pudo fusionar el ${what}.`)),
      },
    )
  }

  const remove = () => {
    if (!group) return
    if (!window.confirm(`¿Borrar el grupo «${group.name}»? Sus ${codes.length} códigos quedan sin grupo.`)) return
    removeGroup.mutate(
      { principalId, groupId: group.id },
      {
        onSuccess: () => toast.success('Grupo borrado: sus códigos quedaron sin grupo'),
        onError: error => toast.error(apiErrorMessage(error, 'No se pudo borrar el grupo.')),
      },
    )
  }

  return (
    <Paper
      withBorder
      radius="md"
      className={`transition-colors ${over ? 'border-ember-ring bg-ember-soft' : ''}`}
      onDragOver={event => {
        if (!event.dataTransfer.types.includes(DRAG_TYPE)) return
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={event => {
        setOver(false)
        const codeId = Number(event.dataTransfer.getData(DRAG_TYPE))
        if (!codeId) return
        event.preventDefault()
        move(codeId, group)
      }}
    >
      <Group gap={8} px="sm" py={8}>
        <UnstyledButton
          onClick={() => setOpen(!open)}
          className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
          aria-expanded={expanded}
        >
          <Chevron className="size-4 shrink-0 text-muted-foreground" />
          {group ? (
            <FolderOpen className="size-4 shrink-0 text-ember-2" />
          ) : (
            <Folder className="size-4 shrink-0 text-muted-foreground" />
          )}
          {renaming ? null : (
            <Text size="sm" fw={500} truncate>
              {group ? group.name : asPrincipal ? 'Sin clasificar' : 'Sin grupo'}
            </Text>
          )}
          {!renaming && (
            <Text size="xs" c="dimmed" className="shrink-0">
              {asPrincipal && group ? (
                codes.length === 1 ? (
                  'Productor independiente'
                ) : (
                  <>
                    <span className="font-mono tabular-nums">{codes.length}</span> productores
                  </>
                )
              ) : codes.length === 1 ? (
                <>
                  <span className="font-mono tabular-nums">1</span> código
                </>
              ) : (
                <>
                  <span className="font-mono tabular-nums">{codes.length}</span> códigos
                </>
              )}
              {group?.organizerCode ? (
                <>
                  {' '}
                  · organizador <span className="font-mono tabular-nums">{group.organizerCode}</span>
                </>
              ) : (
                ''
              )}
            </Text>
          )}
        </UnstyledButton>
        {renaming && group && (
          <form onSubmit={rename}>
            <Group gap={4} wrap="nowrap">
              <TextInput
                aria-label="Nombre del grupo"
                value={name}
                maxLength={120}
                onChange={event => setName(event.currentTarget.value)}
                size="xs"
                w={256}
                autoFocus
              />
              <ActionIcon
                type="submit"
                variant="subtle"
                color="gray"
                disabled={renameGroup.isPending}
                aria-label="Guardar nombre"
              >
                <Check className="size-4" />
              </ActionIcon>
              <ActionIcon
                type="button"
                variant="subtle"
                color="gray"
                onClick={() => setRenaming(false)}
                aria-label="Cancelar"
              >
                <X className="size-4" />
              </ActionIcon>
            </Group>
          </form>
        )}
        {group && merging && (
          <Group gap={4} wrap="nowrap">
            <Select
              aria-label="Fusionar en"
              placeholder={asPrincipal ? 'Elegí el principal' : 'Elegí el grupo'}
              searchable
              nothingFoundMessage="Sin resultados"
              size="xs"
              w={256}
              value={null}
              data={groups
                .filter(other => other.id !== group.id)
                .map(other => ({ value: String(other.id), label: other.name }))}
              onChange={raw => raw !== null && merge(Number(raw))}
              disabled={mergeGroup.isPending}
            />
            <ActionIcon
              type="button"
              variant="subtle"
              color="gray"
              onClick={() => setMerging(false)}
              aria-label="Cancelar"
            >
              <X className="size-4" />
            </ActionIcon>
          </Group>
        )}
        {group && !renaming && !merging && (
          <Group gap={4} wrap="nowrap" className="shrink-0">
            {onEnter && (
              <Button type="button" size="xs" onClick={onEnter} leftSection={<LogIn className="size-3.5" />}>
                Entrar
              </Button>
            )}
            <ActionIcon
              type="button"
              variant="subtle"
              color="gray"
              onClick={() => {
                setName(group.name)
                setRenaming(true)
              }}
              aria-label="Renombrar grupo"
            >
              <Pencil className="size-3.5" />
            </ActionIcon>
            {groups.length > 1 && (
              <ActionIcon
                type="button"
                variant="subtle"
                color="gray"
                onClick={() => setMerging(true)}
                title={asPrincipal ? 'Fusionar con otro principal' : 'Fusionar con otro grupo'}
                aria-label={asPrincipal ? 'Fusionar con otro principal' : 'Fusionar con otro grupo'}
              >
                <Merge className="size-3.5" />
              </ActionIcon>
            )}
            <ActionIcon
              type="button"
              variant="subtle"
              color="gray"
              onClick={remove}
              disabled={removeGroup.isPending}
              aria-label="Borrar grupo"
            >
              <Trash2 className="size-3.5" />
            </ActionIcon>
          </Group>
        )}
      </Group>
      {expanded && (
        <div className="border-t border-line-2">
          <CodesTable
            principalId={principalId}
            codes={codes}
            groups={groups}
            canSetMaster={canSetMaster}
            bare
            empty={group ? 'Arrastrá códigos hasta acá para sumarlos al grupo.' : 'Todos los códigos tienen grupo.'}
          />
        </div>
      )}
    </Paper>
  )
}

/** The codes as a table: the flat list of a small principal, or the inside of a group. */
function CodesTable({
  principalId,
  codes,
  groups,
  canSetMaster,
  empty,
  bare = false,
}: {
  principalId: number
  codes: NetworkTreeCode[]
  groups: CodeGroup[]
  canSetMaster: boolean
  empty: string
  bare?: boolean
}) {
  const table = (
    <Table.ScrollContainer minWidth={620}>
      <Table fz={13} verticalSpacing={8} highlightOnHover>
        <Table.Thead className="bg-secondary/40">
          <Table.Tr className={HEAD_ROW}>
            <Table.Th pl="md">Código</Table.Th>
            <Table.Th>Titular</Table.Th>
            <Table.Th>Lo ven</Table.Th>
            <Table.Th w={0} pr="md" />
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {codes.map(code => (
            <CodeRow key={code.id} principalId={principalId} code={code} groups={groups} canSetMaster={canSetMaster} />
          ))}
          {codes.length === 0 && (
            <Table.Tr>
              <Table.Td colSpan={4} ta="center" py="md" c="dimmed">
                {empty}
              </Table.Td>
            </Table.Tr>
          )}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  )
  if (bare) return table
  return (
    <Paper withBorder radius="md" className="overflow-hidden">
      {table}
    </Paper>
  )
}

/** A new, empty group: codes are dragged into it afterwards. */
function NewGroupForm({ principalId }: { principalId: number }) {
  const { createGroup } = usePrincipalCodeActions()
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) return
    createGroup.mutate(
      { principalId, name: name.trim() },
      {
        onSuccess: created => {
          toast.success(`Grupo «${created.name}» creado: arrastrá códigos hasta él`)
          setName('')
          setAdding(false)
        },
        onError: error => toast.error(apiErrorMessage(error, 'No se pudo crear el grupo.')),
      },
    )
  }

  if (!adding) {
    return (
      <Button
        type="button"
        variant="default"
        size="sm"
        onClick={() => setAdding(true)}
        leftSection={<FolderPlus className="size-4" />}
      >
        Nuevo grupo
      </Button>
    )
  }
  return (
    <form onSubmit={submit}>
      <Group gap={4} wrap="nowrap">
        <TextInput
          aria-label="Nombre del grupo nuevo"
          value={name}
          maxLength={120}
          onChange={event => setName(event.currentTarget.value)}
          placeholder="Nombre del grupo"
          w={224}
          autoFocus
        />
        <Button type="submit" size="sm" loading={createGroup.isPending} disabled={!name.trim()}>
          Crear
        </Button>
        <ActionIcon
          type="button"
          variant="subtle"
          color="gray"
          size="lg"
          onClick={() => setAdding(false)}
          aria-label="Cancelar"
        >
          <X className="size-4" />
        </ActionIcon>
      </Group>
    </form>
  )
}

function CodeRow({
  principalId,
  code,
  groups,
  canSetMaster,
}: {
  principalId: number
  code: NetworkTreeCode
  groups: CodeGroup[]
  canSetMaster: boolean
}) {
  const { updateCode } = usePrincipalCodeActions()
  const move = useMoveCode(principalId)
  const [editing, setEditing] = useState(false)
  const [holder, setHolder] = useState(code.holderName ?? '')

  const save = (data: { holderName?: string; isActive?: boolean; isMaster?: true }, done: string) =>
    updateCode.mutate(
      { principalId, codeId: code.id, data },
      {
        onSuccess: () => {
          toast.success(done)
          setEditing(false)
        },
        onError: error => toast.error(apiErrorMessage(error, 'No se pudo actualizar el código.')),
      },
    )

  const saveHolder = (event: FormEvent) => {
    event.preventDefault()
    save({ holderName: holder.trim() }, 'Titular actualizado')
  }

  return (
    <Table.Tr
      className={`align-top ${code.isActive ? '' : 'opacity-70'} ${groups.length > 0 ? 'cursor-grab active:cursor-grabbing' : ''}`}
      draggable={groups.length > 0}
      onDragStart={event => {
        event.dataTransfer.setData(DRAG_TYPE, String(code.id))
        event.dataTransfer.effectAllowed = 'move'
      }}
    >
      <Table.Td pl="md">
        <Group gap={6}>
          {groups.length > 0 && <GripVertical className="size-3.5 shrink-0 text-muted-foreground" />}
          <Text size="sm" fw={500} className="font-mono tabular-nums">
            {code.code}
          </Text>
          {code.isMaster && (
            <Badge variant="light" color="gray" size="sm" radius="sm">
              master
            </Badge>
          )}
          {!code.isActive && (
            <Badge variant="outline" color="gray" size="sm" radius="sm">
              inactivo
            </Badge>
          )}
          {code.triunfoBlocked && (
            <Badge variant="outline" color="gray" size="sm" radius="sm">
              bloqueado en Triunfo
            </Badge>
          )}
        </Group>
      </Table.Td>
      <Table.Td>
        {editing ? (
          <form onSubmit={saveHolder}>
            <Group gap={4} wrap="nowrap">
              <TextInput
                aria-label={`Titular del código ${code.code}`}
                value={holder}
                maxLength={120}
                onChange={event => setHolder(event.currentTarget.value)}
                size="xs"
                w={224}
                autoFocus
                onFocus={event => event.currentTarget.select()}
              />
              <ActionIcon
                type="submit"
                variant="subtle"
                color="gray"
                loading={updateCode.isPending}
                aria-label="Guardar titular"
              >
                <Check className="size-4" />
              </ActionIcon>
              <ActionIcon
                type="button"
                variant="subtle"
                color="gray"
                onClick={() => setEditing(false)}
                aria-label="Cancelar"
              >
                <X className="size-4" />
              </ActionIcon>
            </Group>
          </form>
        ) : (
          <UnstyledButton
            onClick={() => {
              setHolder(code.holderName ?? '')
              setEditing(true)
            }}
            className="group flex items-center gap-1.5 text-left text-[13px] hover:text-foreground"
          >
            {code.holderName ?? <span className="text-muted-foreground">Sin titular</span>}
            <Pencil className="size-3 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
            <span className="sr-only">Editar titular</span>
          </UnstyledButton>
        )}
      </Table.Td>
      <Table.Td>
        {code.admins.length > 0 ? (
          <Group gap={4}>
            {code.admins.map(admin => (
              <Badge key={admin.id} variant="light" color="gray" size="sm" radius="sm" tt="none" fw={500}>
                {admin.name ?? `Usuario ${admin.id}`}
              </Badge>
            ))}
          </Group>
        ) : (
          <Text size="xs" c="dimmed" component="span">
            sin usuario
          </Text>
        )}
      </Table.Td>
      <Table.Td pr="md" ta="right">
        <Group gap={4} justify="flex-end" wrap="nowrap">
          {groups.length > 0 && (
            <Select
              aria-label={`Grupo del código ${code.code}`}
              size="xs"
              w={160}
              allowDeselect={false}
              value={code.groupId == null ? NO_GROUP : String(code.groupId)}
              data={[
                { value: NO_GROUP, label: 'Sin grupo' },
                ...groups.map(group => ({ value: String(group.id), label: group.name })),
              ]}
              onChange={value => {
                if (value === null) return
                const id = value === NO_GROUP ? null : Number(value)
                move(code.id, groups.find(group => group.id === id) ?? null)
              }}
              comboboxProps={{ width: 'max-content' }}
            />
          )}
          {canSetMaster && !code.isMaster && code.isActive && (
            <Button
              variant="subtle"
              color="gray"
              size="compact-xs"
              disabled={updateCode.isPending}
              onClick={() => save({ isMaster: true }, `${code.code} es ahora el código master`)}
            >
              Marcar master
            </Button>
          )}
          {!code.isMaster && (
            <Button
              variant="subtle"
              color="gray"
              size="compact-xs"
              disabled={updateCode.isPending}
              onClick={() =>
                save({ isActive: !code.isActive }, code.isActive ? 'Código desactivado' : 'Código activado')
              }
            >
              {code.isActive ? 'Desactivar' : 'Activar'}
            </Button>
          )}
        </Group>
      </Table.Td>
    </Table.Tr>
  )
}

function NewCodeForm({ principalId }: { principalId: number }) {
  const { createCode } = usePrincipalCodeActions()
  const [code, setCode] = useState('')
  const [holder, setHolder] = useState('')
  const trimmed = code.trim()
  const invalid = trimmed.length > 0 && !isValidCode(trimmed)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!trimmed || invalid) return
    createCode.mutate(
      { principalId, data: { code: trimmed, ...(holder.trim() ? { holderName: holder.trim() } : {}) } },
      {
        onSuccess: created => {
          toast.success(`Código ${created.code} agregado`)
          setCode('')
          setHolder('')
        },
        onError: error => toast.error(apiErrorMessage(error, 'No se pudo agregar el código.')),
      },
    )
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-1.5">
      <Group gap="xs">
        <TextInput
          aria-label="Código nuevo"
          value={code}
          maxLength={20}
          onChange={event => setCode(event.currentTarget.value)}
          placeholder="Código"
          w={128}
          classNames={{ input: 'font-mono' }}
        />
        <TextInput
          aria-label="Titular del código nuevo"
          value={holder}
          maxLength={120}
          onChange={event => setHolder(event.currentTarget.value)}
          placeholder="Titular (opcional)"
          className="min-w-0 flex-1 sm:max-w-xs"
        />
        <Button
          type="submit"
          variant="default"
          size="sm"
          disabled={!trimmed}
          loading={createCode.isPending}
          leftSection={<Plus className="size-4" />}
        >
          Agregar código
        </Button>
      </Group>
      {invalid && (
        <Text size="xs" c="red">
          {CODE_HINT}
        </Text>
      )}
    </form>
  )
}
