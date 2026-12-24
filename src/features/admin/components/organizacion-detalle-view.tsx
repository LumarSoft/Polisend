'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { ArrowLeft, Building2, KeyRound, Plus, Users } from 'lucide-react'
import { toast } from 'sonner'
import { ActionIcon, Badge, Button, Group, Paper, Stack, Text, TextInput } from '@mantine/core'
import { ApiError } from '@/lib/api-client'
import type { OrganizationDetail } from '@/types/api/organizations'
import { useRole } from '../hooks/use-role'
import { isAdminRole, isSuperAdminRole } from '../lib/roles'
import { useOrganization, useOrganizationMutations } from '../hooks/use-organizations'
import { useOrganizationLogo } from '../hooks/use-organization-logo'
import { usePlatformZones } from '../hooks/use-platform-structure'
import { networkUsersHref } from '../lib/network-links'
import { initialsOf } from '../lib/org-brand'
import { LogoUploader } from './logo-uploader'
import { OrganizacionPlan } from './organizacion-plan'
import { BillingSummary, CodesTable, NumbersSection } from './organizacion-secciones'
import { OrganizacionTriunfo } from './organizacion-triunfo'
import { OrganizacionTriunfoErrores } from './organizacion-triunfo-errores'
import { OrganizationZoneSelect } from './organizacion-zona'
import { PageContainer, PageHeader, PanelState } from './panel-ui'

function errMsg(error: unknown, fallback = 'No se pudo guardar. Intentá de nuevo.') {
  return error instanceof ApiError ? error.message : fallback
}

/**
 * The organization's accounts live in Usuarios (one screen, one form, by invitation for the platform): here only how
 * many it has and the way there.
 */
function UsersLink({ orgId, users }: { orgId: number; users: OrganizationDetail['users'] }) {
  const superAdmins = users.filter(user => isSuperAdminRole(user.role)).length
  const admins = users.filter(user => isAdminRole(user.role)).length
  return (
    <Paper component="section" withBorder radius="md" p="md">
      <Group justify="space-between" gap="sm">
        <Stack gap={2}>
          <Text component="h2" fz={14} fw={600}>
            Usuarios
          </Text>
          <Text size="sm" c="dimmed">
            {users.length === 0
              ? 'Todavía no tiene usuarios. Su primer SuperAdmin entra por invitación, desde Usuarios.'
              : `${superAdmins === 1 ? '1 SuperAdmin' : `${superAdmins} SuperAdmin`} · ${admins === 1 ? '1 Admin' : `${admins} Admin`}`}
          </Text>
        </Stack>
        <Button
          component={Link}
          href={networkUsersHref(orgId)}
          variant="default"
          size="sm"
          leftSection={<Users className="size-4" />}
        >
          Ver usuarios
        </Button>
      </Group>
    </Paper>
  )
}

/**
 * Full-page detail of one organization.
 *
 * Lives on its own route rather than in a side sheet: the billing cards plus the
 * numbers and codes tables need the whole width to stay readable.
 */
export function OrganizacionDetalleView({ orgId }: { orgId: number }) {
  const { isDeveloper, isLoading: roleLoading } = useRole()
  const { data: org, isLoading } = useOrganization(Number.isFinite(orgId) ? orgId : null)
  const { addCode, updateCode, setActive } = useOrganizationMutations(orgId)
  const logo = useOrganizationLogo(orgId)
  const { data: zones = [] } = usePlatformZones(isDeveloper)

  const [newCode, setNewCode] = useState('')
  const [newCodeHolder, setNewCodeHolder] = useState('')

  const submitCode = (e: FormEvent) => {
    e.preventDefault()
    if (!newCode.trim()) return
    addCode.mutate(
      { id: orgId, data: { code: newCode.trim(), holderName: newCodeHolder.trim() || undefined } },
      {
        onSuccess: () => {
          toast.success('Código agregado')
          setNewCode('')
          setNewCodeHolder('')
        },
        onError: e2 => toast.error(errMsg(e2)),
      },
    )
  }

  if (!roleLoading && !isDeveloper) {
    return (
      <PageContainer>
        <PanelState kind="empty" icon={KeyRound} title="Esta sección es exclusiva de Developer (Lumar)." />
      </PageContainer>
    )
  }

  if (isLoading || !org) {
    return (
      <PageContainer>
        <PanelState kind="loading" skeleton="cards" />
      </PageContainer>
    )
  }

  return (
    <PageContainer>
      <Link
        href="/admin/organizaciones"
        className="mb-3 flex w-fit items-center gap-1.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" />
        Organizaciones
      </Link>

      <PageHeader
        title={org.name}
        icon={Building2}
        actions={
          <Button
            variant="default"
            size="sm"
            disabled={setActive.isPending}
            onClick={() =>
              setActive.mutate(
                { id: orgId, isActive: !org.isActive },
                {
                  onSuccess: () => toast.success(org.isActive ? 'Organización desactivada' : 'Organización activada'),
                  onError: e => toast.error(errMsg(e)),
                },
              )
            }
          >
            {org.isActive ? 'Desactivar organización' : 'Activar organización'}
          </Button>
        }
      >
        <Group gap={6} mt={10}>
          <Badge variant="light" color="gray" size="sm" radius="sm" tt="none" className="font-mono">
            slug: {org.slug}
          </Badge>
          {org.masterCode && (
            <Badge variant="light" color="gray" size="sm" radius="sm" tt="none" className="font-mono">
              master {org.masterCode}
            </Badge>
          )}
          <Badge variant="light" color={org.isActive ? 'green' : 'red'} size="sm" radius="sm">
            {org.isActive ? 'Activa' : 'Inactiva'}
          </Badge>
        </Group>
        <Group gap={8} mt={10}>
          <Text size="sm" c="dimmed">
            Zona
          </Text>
          <OrganizationZoneSelect organization={org} zones={zones} />
        </Group>
      </PageHeader>

      <Stack gap="xl">
        <section className="flex flex-col gap-2">
          <Text component="h2" fz={14} fw={600}>
            Logo
          </Text>
          <Paper withBorder radius="md" p="md">
            <Text size="sm" c="dimmed" mb="sm">
              Lo ven sus usuarios en el panel y sus asegurados en la credencial impresa. Sin logo, las iniciales.
            </Text>
            <LogoUploader
              brand={{
                name: org.name,
                signature: org.name,
                mark: 'initials',
                initials: initialsOf(org.name),
                logoUrl: org.logoUrl ?? null,
              }}
              upload={logo.upload}
              remove={logo.remove}
              canEdit
            />
          </Paper>
        </section>

        <OrganizacionPlan org={org} />

        <BillingSummary billing={org.billing} numbers={org.numbers} />

        <NumbersSection numbers={org.numbers} />

        {/* Producer codes */}
        <section className="flex flex-col gap-2">
          <Text component="h2" fz={14} fw={600}>
            Códigos de productor (<span className="font-mono tabular-nums">{org.codes.length}</span>)
          </Text>

          <form onSubmit={submitCode}>
            <Group gap="xs" align="flex-end">
              <TextInput
                id="new-code"
                label="Código"
                size="sm"
                value={newCode}
                onChange={e => setNewCode(e.currentTarget.value)}
                placeholder="8074"
                w={112}
                classNames={{ input: 'font-mono' }}
              />
              <TextInput
                id="new-code-holder"
                label="Titular"
                size="sm"
                value={newCodeHolder}
                onChange={e => setNewCodeHolder(e.currentTarget.value)}
                placeholder="Nombre (opcional)"
                w={224}
              />
              <ActionIcon
                type="submit"
                variant="filled"
                size={36}
                loading={addCode.isPending}
                aria-label="Agregar código"
              >
                <Plus className="size-4" />
              </ActionIcon>
            </Group>
          </form>

          <CodesTable
            codes={org.codes}
            toggling={updateCode.isPending}
            onToggle={(codeId, isActive) =>
              updateCode.mutate(
                { id: orgId, codeId, data: { isActive } },
                { onError: () => toast.error('No se pudo actualizar.') },
              )
            }
          />
        </section>

        <OrganizacionTriunfo orgId={orgId} />
        <OrganizacionTriunfoErrores orgId={orgId} />

        <UsersLink orgId={orgId} users={org.users} />

        <Group gap={6} wrap="nowrap">
          <KeyRound className="size-3.5 shrink-0 text-muted-foreground" />
          <Text size="xs" c="dimmed">
            Los datos de consumo corresponden al período {org.billing.period} y se actualizan a medida que el bot opera.
          </Text>
        </Group>
      </Stack>
    </PageContainer>
  )
}
