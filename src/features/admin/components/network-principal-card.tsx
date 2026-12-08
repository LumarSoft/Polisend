'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import {
  ChevronDown,
  ChevronRight,
  LogIn,
  MessageSquare,
  Phone,
  PlugZap,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react'
import { Badge, Button, Group, Paper, Text, UnstyledButton } from '@mantine/core'
import type { NetworkTreeGroup, NetworkTreePrincipal } from '@/types/api/hierarchy'
import { useShowHiddenCodes, visibleCodes } from '../hooks/use-hidden-codes'
import { networkUsersHref } from '../lib/network-links'
import { PrincipalCodesBlock } from './principal-codes-block'

const int = (n: number) => n.toLocaleString('es-AR')
const day = (iso: string) => new Date(iso).toLocaleDateString('es-AR', { day: 'numeric', month: 'numeric' })

/** A count and its noun, the number in the panel's mono figures. */
function plural(n: number, one: string, many: string): ReactNode {
  return (
    <>
      <span className="font-mono tabular-nums">{int(n)}</span> {n === 1 ? one : many}
    </>
  )
}

function Stat({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="flex items-center gap-1.5 text-[12.5px] [&_svg]:size-3.5 [&_svg]:text-muted-foreground">
      {icon}
      <span>{children}</span>
    </span>
  )
}

/** The badges next to a principal's name. */
function HomeBadge() {
  return (
    <Badge variant="light" color="gray" size="sm" radius="sm" tt="none">
      Tu principal
    </Badge>
  )
}

function ActingBadge() {
  return (
    <Badge variant="light" size="sm" radius="sm" tt="none">
      Trabajando acá
    </Badge>
  )
}

function InactiveBadge() {
  return (
    <Badge variant="outline" color="gray" size="sm" radius="sm" tt="none">
      Inactivo
    </Badge>
  )
}

/** The «Productores (n)» toggle at the foot of a card. */
function CodesToggle({
  open,
  disabled,
  count,
  onToggle,
}: {
  open: boolean
  disabled: boolean
  count: number
  onToggle: () => void
}) {
  const Chevron = open ? ChevronDown : ChevronRight
  return (
    <UnstyledButton
      onClick={onToggle}
      disabled={disabled}
      aria-expanded={open}
      className="flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground disabled:cursor-default"
    >
      <Chevron className="size-4" />
      Productores (<span className="font-mono tabular-nums">{count}</span>)
    </UnstyledButton>
  )
}

interface NetworkPrincipalCardProps {
  principal: NetworkTreePrincipal
  /** The Productor filter: open the codes on that one only. */
  onlyCodeId: number | null
  /** It is the principal the Owner is working on now. */
  isActing: boolean
  /** False while the filter's list does not have it yet (just created). */
  canEnter: boolean
  onEnter: () => void
}

/** One principal of "Mi red": its counters (no amounts), its productores, and where to go from it. */
export function NetworkPrincipalCard({
  principal,
  onlyCodeId,
  isActing,
  canEnter,
  onEnter,
}: NetworkPrincipalCardProps) {
  const [codesOpen, setCodesOpen] = useState(false)
  const [showHidden] = useShowHiddenCodes()
  const visibleCount = visibleCodes(principal.codes, showHidden).length
  const showCodes = codesOpen || onlyCodeId !== null
  const { users, numbers, triunfo } = principal

  return (
    <Paper withBorder radius="md" p="md" className="flex flex-col gap-3" data-help="principal-red">
      <Group justify="space-between" align="flex-start" gap="sm">
        <div className="flex min-w-0 flex-col gap-1">
          <Group gap={8}>
            <Text component="h3" fz={15} fw={600}>
              {principal.name}
            </Text>
            {principal.isHome && <HomeBadge />}
            {isActing && <ActingBadge />}
            {!principal.isActive && <InactiveBadge />}
          </Group>
          <Text size="xs" c="dimmed">
            {principal.masterCode ? (
              <>
                master <span className="font-mono tabular-nums">{principal.masterCode}</span> ·{' '}
              </>
            ) : (
              ''
            )}
            {principal.plan ? `Plan ${principal.plan}` : 'Sin plan asignado'}
          </Text>
        </div>
        <Group gap={6}>
          <Button
            component={Link}
            href={networkUsersHref(principal.id)}
            variant="default"
            size="xs"
            leftSection={<Users className="size-3.5" />}
          >
            Ver usuarios
          </Button>
          <EnterButton name={principal.name} canEnter={canEnter} onEnter={onEnter} />
        </Group>
      </Group>

      <div className="flex flex-wrap gap-x-5 gap-y-1.5">
        {users.superAdmins === 0 ? (
          <Link
            href={networkUsersHref(principal.id, { newSuperAdmin: true })}
            className="flex items-center gap-1.5 text-[12.5px] font-medium text-amber-700 hover:underline dark:text-amber-400"
          >
            <UserPlus className="size-3.5" />
            Sin SuperAdmin · crear uno
            {users.admins > 0 && <span className="font-normal">({plural(users.admins, 'Admin', 'Admin')})</span>}
          </Link>
        ) : (
          <Stat icon={<Users />}>
            {plural(users.superAdmins, 'SuperAdmin', 'SuperAdmin')} · {plural(users.admins, 'Admin', 'Admin')}
          </Stat>
        )}
        <Stat icon={<Phone />}>
          {plural(numbers.total, 'número', 'números')}
          {numbers.failing > 0 && (
            <Text component="span" c="red" inherit>
              {' '}
              · {numbers.failing === 1 ? '1 con falla' : `${int(numbers.failing)} con falla`}
            </Text>
          )}
        </Stat>
        <Stat icon={<ShieldCheck />}>{plural(principal.clients, 'asegurado', 'asegurados')}</Stat>
        <Stat icon={<MessageSquare />}>{plural(principal.messagesThisMonth, 'token', 'tokens')} este mes</Stat>
        <Stat icon={<PlugZap />}>
          {!triunfo.configured ? (
            <Text component="span" c="dimmed" inherit>
              Triunfo sin configurar
            </Text>
          ) : triunfo.failingSince ? (
            <Text component="span" c="red" inherit>
              Triunfo con falla desde el <span className="font-mono tabular-nums">{day(triunfo.failingSince)}</span>
            </Text>
          ) : (
            'Triunfo conectado'
          )}
        </Stat>
      </div>

      <div className="border-t border-line-2 pt-2">
        <CodesToggle
          open={showCodes}
          disabled={onlyCodeId !== null}
          count={visibleCount}
          onToggle={() => setCodesOpen(!codesOpen)}
        />
        {showCodes && (
          <div className="mt-3">
            <PrincipalCodesBlock
              principalId={principal.id}
              codes={principal.codes}
              groups={principal.groups}
              onlyCodeId={onlyCodeId}
            />
          </div>
        )}
      </div>
    </Paper>
  )
}

/** Whether anyone uses the platform there as SuperAdmin or Admin: Mi red shows a card only for those. */
export function hasPlatformUsers(users: { superAdmins: number; admins: number } | undefined): boolean {
  return !!users && users.superAdmins + users.admins > 0
}

function EnterButton({ name, canEnter, onEnter }: { name: string; canEnter: boolean; onEnter: () => void }) {
  return (
    <Button
      size="xs"
      onClick={onEnter}
      disabled={!canEnter}
      title={canEnter ? `Trabajar en ${name}` : 'Actualizando tu red…'}
      leftSection={<LogIn className="size-3.5" />}
    >
      Entrar
    </Button>
  )
}

interface NetworkGroupCardProps {
  /** The principal that holds the zone's productores (`groupsAsPrincipals`). */
  holder: NetworkTreePrincipal
  /** One of its groups, a principal of the zone with users. */
  group: NetworkTreeGroup
  onlyCodeId: number | null
  isActing: boolean
  canEnter: boolean
  onEnter: () => void
}

/**
 * A zone's principal that is a group of the principal holding the zone's productores, when people use the platform
 * there: the same card as a principal's, with what applies to a group (its users, productores and insured clients;
 * the numbers, tokens and Triunfo are the zone's).
 */
export function NetworkGroupCard({ holder, group, onlyCodeId, isActing, canEnter, onEnter }: NetworkGroupCardProps) {
  const [codesOpen, setCodesOpen] = useState(false)
  const [showHidden] = useShowHiddenCodes()
  const codes = holder.codes.filter(code => code.groupId === group.id)
  const visibleCount = visibleCodes(codes, showHidden).length
  const showCodes = codesOpen || onlyCodeId !== null
  const users = group.users ?? { superAdmins: 0, admins: 0 }

  return (
    <Paper withBorder radius="md" p="md" className="flex flex-col gap-3" data-help="principal-red">
      <Group justify="space-between" align="flex-start" gap="sm">
        <div className="flex min-w-0 flex-col gap-1">
          <Group gap={8}>
            <Text component="h3" fz={15} fw={600}>
              {group.name}
            </Text>
            {isActing && <ActingBadge />}
          </Group>
          <Text size="xs" c="dimmed">
            {group.organizerCode ? (
              <>
                organizador <span className="font-mono tabular-nums">{group.organizerCode}</span> ·{' '}
              </>
            ) : (
              ''
            )}
            {codes.length === 1 ? 'Productor independiente' : plural(codes.length, 'productor', 'productores')}
          </Text>
        </div>
        <Group gap={6}>
          <Button
            component={Link}
            href={networkUsersHref(holder.id, { groupId: group.id })}
            variant="default"
            size="xs"
            leftSection={<Users className="size-3.5" />}
          >
            Ver usuarios
          </Button>
          <EnterButton name={group.name} canEnter={canEnter} onEnter={onEnter} />
        </Group>
      </Group>

      <div className="flex flex-wrap gap-x-5 gap-y-1.5">
        {users.superAdmins === 0 ? (
          <span className="flex items-center gap-1.5 text-[12.5px] font-medium text-amber-700 dark:text-amber-400">
            <UserPlus className="size-3.5" />
            Sin SuperAdmin
            {users.admins > 0 && <span className="font-normal">({plural(users.admins, 'Admin', 'Admin')})</span>}
          </span>
        ) : (
          <Stat icon={<Users />}>
            {plural(users.superAdmins, 'SuperAdmin', 'SuperAdmin')} · {plural(users.admins, 'Admin', 'Admin')}
          </Stat>
        )}
        <Stat icon={<ShieldCheck />}>{plural(group.clients ?? 0, 'asegurado', 'asegurados')}</Stat>
      </div>

      <div className="border-t border-line-2 pt-2">
        <CodesToggle
          open={showCodes}
          disabled={onlyCodeId !== null}
          count={visibleCount}
          onToggle={() => setCodesOpen(!codesOpen)}
        />
        {showCodes && (
          <div className="mt-3">
            <PrincipalCodesBlock
              principalId={holder.id}
              codes={holder.codes}
              groups={holder.groups}
              asPrincipals
              onlyGroupId={group.id}
              onlyCodeId={onlyCodeId}
            />
          </div>
        )}
      </div>
    </Paper>
  )
}

/**
 * A principal nobody uses the platform in yet (no SuperAdmin nor Admin): one line in Mi red, with its productores a
 * click away, «crear SuperAdmin» and «Entrar».
 */
export function NetworkPrincipalRow({ principal, onlyCodeId, isActing, canEnter, onEnter }: NetworkPrincipalCardProps) {
  const [open, setOpen] = useState(false)
  const [showHidden] = useShowHiddenCodes()
  const visibleCount = visibleCodes(principal.codes, showHidden).length
  const expanded = open || onlyCodeId !== null
  const Chevron = expanded ? ChevronDown : ChevronRight

  return (
    <Paper withBorder radius="md" data-help="principal-red-sin-usuarios">
      <Group gap={8} px="sm" py={8}>
        <UnstyledButton
          onClick={() => setOpen(!open)}
          disabled={onlyCodeId !== null}
          aria-expanded={expanded}
          className="flex min-w-0 flex-1 items-center gap-1.5 text-left disabled:cursor-default"
        >
          <Chevron className="size-4 shrink-0 text-muted-foreground" />
          <Text size="sm" fw={500} truncate>
            {principal.name}
          </Text>
          <Text size="xs" c="dimmed" className="shrink-0">
            {principal.masterCode ? (
              <>
                master <span className="font-mono tabular-nums">{principal.masterCode}</span> ·{' '}
              </>
            ) : (
              ''
            )}
            {plural(visibleCount, 'productor', 'productores')}
          </Text>
          {principal.isHome && <HomeBadge />}
          {isActing && <ActingBadge />}
          {!principal.isActive && <InactiveBadge />}
        </UnstyledButton>
        <Link
          href={networkUsersHref(principal.id, { newSuperAdmin: true })}
          className="flex items-center gap-1 text-[12.5px] font-medium text-amber-700 hover:underline dark:text-amber-400"
        >
          <UserPlus className="size-3.5" /> Crear SuperAdmin
        </Link>
        <EnterButton name={principal.name} canEnter={canEnter} onEnter={onEnter} />
      </Group>
      {expanded && (
        <div className="border-t border-line-2 px-3 py-3">
          <PrincipalCodesBlock
            principalId={principal.id}
            codes={principal.codes}
            groups={principal.groups}
            onlyCodeId={onlyCodeId}
          />
        </div>
      )}
    </Paper>
  )
}
