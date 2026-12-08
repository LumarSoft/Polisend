'use client'

import { LifeBuoy } from 'lucide-react'
import { Button, Group, Text } from '@mantine/core'
import { useSupport } from '../context/support-context'
import { useProfile } from '../hooks/use-profile'
import { ROLES, roleLabel } from '../lib/roles'

/**
 * Over every screen while an Owner is inside another user's panel giving support: whose panel it is, that what it does
 * is recorded as the Owner's, and the way back to its own panel. Nothing shows outside support.
 */
export function SupportBanner() {
  const { active, exit } = useSupport()
  const { data: profile } = useProfile()
  if (!active || !profile?.supportedBy) return null

  const who = profile.name || profile.email
  // An Admin that is SuperAdmin of a zone's groups is shown as SuperAdmin, as everywhere in the panel.
  const role = roleLabel(profile.managedGroups?.length ? ROLES.superAdmin : profile.role)
  const where = profile.organization?.displayName ?? profile.organization?.name
  return (
    <Group
      role="status"
      gap="sm"
      px="md"
      py={8}
      bg="var(--mantine-color-yellow-light)"
      className="border-b border-line-2"
    >
      <LifeBuoy className="size-4 shrink-0 text-ink-3" />
      <Text size="sm" className="min-w-0 flex-1">
        <Text span fw={600} inherit>
          Modo soporte
        </Text>{' '}
        · Estás en el panel de{' '}
        <Text span fw={500} inherit>
          {who}
        </Text>
        <Text span c="dimmed" inherit>
          {' '}
          ({role}
          {where ? ` de ${where}` : ''})
        </Text>
        . Lo que hagas queda registrado a tu nombre.
      </Text>
      <Button size="xs" variant="default" onClick={exit}>
        Salir del soporte
      </Button>
    </Group>
  )
}
