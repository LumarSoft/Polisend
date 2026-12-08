'use client'

import type { ReactNode } from 'react'
import { Building2 } from 'lucide-react'
import { Stack, Text, ThemeIcon, Title } from '@mantine/core'
import { useActingPrincipal } from '../context/acting-principal-context'
import { NO_ZONE } from '../lib/network'
import { NetworkFilter } from './network-filter'

/**
 * Work screens show one principal at a time. For an Owner whose zone change left the principal unset, this shows
 * «Elegí un principal de la zona X» (with the filter to choose it, unless the screen shows it already) instead of the screen's content; for everyone else,
 * and once a principal is chosen, it renders its children untouched.
 */
export function RequirePrincipal({
  children,
  showFilter = true,
}: {
  children: ReactNode
  /** Off where the screen already shows the cascading filter above. */
  showFilter?: boolean
}) {
  const { isOwnerSession, hasPrincipal, zone } = useActingPrincipal()
  if (!isOwnerSession || hasPrincipal) return children

  const title = zone && zone.key !== NO_ZONE ? `Elegí un principal de la zona ${zone.name}` : 'Elegí un principal'
  return (
    <Stack align="center" gap="md" ta="center" maw={768} mx="auto" w="100%" px="md" py={64}>
      <ThemeIcon variant="light" size={44} radius="xl">
        <Building2 className="size-5" />
      </ThemeIcon>
      <div>
        <Title order={2} fz={18} fw={600}>
          {title}
        </Title>
        <Text size="sm" c="dimmed" mt={6}>
          Las pantallas de trabajo muestran un principal por vez: elegilo para ver sus datos.
        </Text>
      </div>
      {showFilter && <NetworkFilter showProducer={false} className="justify-center" />}
    </Stack>
  )
}
