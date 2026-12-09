'use client'

import { useState, type FormEvent, type ReactNode } from 'react'
import Link from 'next/link'
import { Bot, Clock, ImageIcon, PlugZap, Settings, ShieldCheck, Smartphone, Tags, UserRound } from 'lucide-react'
import { toast } from 'sonner'
import { Alert, Anchor, Button, Checkbox, Paper, Skeleton, Stack, Tabs, Text, TextInput } from '@mantine/core'
import { cn } from '@/lib/utils'
import { useProfile } from '../hooks/use-profile'
import { useProducerConfig } from '../hooks/use-producer-config'
import { useUpdateProducerConfig } from '../hooks/use-update-producer-config'
import { useRole } from '../hooks/use-role'
import { useOwnLogo } from '../hooks/use-organization-logo'
import { usePanelBrand } from '../hooks/use-panel-brand'
import { useHomeProfile } from '../hooks/use-profile'
import { useShowHiddenCodes } from '../hooks/use-hidden-codes'
import { useActingPrincipal } from '../context/acting-principal-context'
import { brandOf } from '../lib/org-brand'
import { LogoUploader } from './logo-uploader'
import { BotProfileSection } from './bot-profile-section'
import { DocumentSettingsSection } from './document-settings-section'
import { PricingPlansSection } from './pricing-plans-section'
import { BusinessHoursSection } from './business-hours-section'
import { CoverageSettingsSection } from './coverage-settings-section'
import { MotoCoverageSettingsSection } from './moto-coverage-settings-section'
import { SuperAdminOnlyNote } from './super-admin-only-note'
import { MyAccountSection } from './my-account-section'
import { OwnNumberSettings } from './own-number-settings'
import { TriunfoSettingsSection } from './triunfo-settings-section'
import { TriunfoWsSection } from './triunfo-ws-section'
import { TriunfoCodeCredentialsSection } from './triunfo-code-credentials-section'
import { splitNames } from '../lib/number-assistant-form'
import { useUrlTab } from '../hooks/use-panel-link'
import { useTenantQueriesEnabled } from '../hooks/use-tenant-queries'
import { PageContainer, PageHeader, PanelState } from './panel-ui'

/** "Mili, Milagros" → ["Mili", "Milagros"]. */
/** How the bot names the organization: its name and an optional short name ("Seguros del Litoral (SDL)"). */
interface OrgNaming {
  name: string
  shortName: string | null
}

/** One settings block: a bordered paper with a 14 px title and a dimmed line under it. */
function SettingsCard({
  title,
  description,
  className,
  children,
  ...rest
}: {
  title: ReactNode
  description?: ReactNode
  className?: string
  children?: ReactNode
  'data-help'?: string
}) {
  return (
    <Paper withBorder radius="md" p="md" className={cn('max-w-xl', className)} {...rest}>
      <Text component="h2" fz={14} fw={600}>
        {title}
      </Text>
      {description && (
        <Text fz={13} c="dimmed" mt={4}>
          {description}
        </Text>
      )}
      {children && <div className="mt-4">{children}</div>}
    </Paper>
  )
}

/** Reminds the SuperAdmin that this is the whole organization's; each number's own assistant is in Números. */
function OwnNumberHint() {
  return (
    <Alert
      variant="light"
      color="violet"
      radius="md"
      icon={<Smartphone className="size-4" />}
      className="max-w-xl"
      styles={{ message: { fontSize: 13 } }}
    >
      Esto vale para los números que no tienen lo suyo. El bot se enciende y se apaga en cada número, y cada número
      tiene sus feriados y pausas; también se le puede dar su propio nombre, personas, horario y datos. Todo eso está en{' '}
      <Anchor component={Link} href="/admin/numeros" fz={13} fw={500}>
        Números → Asistente
      </Anchor>
      .
    </Alert>
  )
}

/**
 * Tells a branch's admin that this tab is the whole organization's, read only,
 * and where their own number's version is (Configuración → Asistente).
 */
function OrganizationOnlyHint({ what }: { what: string }) {
  return (
    <Alert
      variant="light"
      color="violet"
      radius="md"
      icon={<Smartphone className="size-4" />}
      className="max-w-xl"
      styles={{ message: { fontSize: 13 } }}
    >
      Esto es de toda la organización y solo un SuperAdmin lo cambia. {what} se cambia en{' '}
      <Anchor component={Link} href="/admin/configuracion?tab=asistente" fz={13} fw={500}>
        Configuración → Asistente
      </Anchor>
      .
    </Alert>
  )
}

function BotConfigForm({
  initialName,
  initialStaff,
  org,
  canEdit,
}: {
  initialName: string
  initialStaff: string[]
  org: OrgNaming
  canEdit: boolean
}) {
  const updateConfig = useUpdateProducerConfig()
  const [botName, setBotName] = useState(initialName)
  const [staff, setStaff] = useState(initialStaff.join(', '))

  const nameChanged = botName.trim() !== initialName.trim()
  const staffChanged = splitNames(staff).join(',') !== initialStaff.join(',')
  const hasChanges = nameChanged || staffChanged

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!hasChanges) return

    updateConfig.mutate(
      {
        ...(nameChanged ? { botName: botName.trim() } : {}),
        ...(staffChanged ? { staffNames: splitNames(staff) } : {}),
      },
      {
        onSuccess: () => toast.success('Asistente actualizado'),
        onError: () => toast.error('No se pudo guardar. Intentá de nuevo.'),
      },
    )
  }

  const preview = botName.trim()
    ? `Soy ${botName.trim()}, el asistente de ${org.name}`
    : `Soy el asistente de ${org.name}${org.shortName ? ` (${org.shortName})` : ''}`

  return (
    <SettingsCard
      data-help="config-bot"
      title="Asistente de WhatsApp"
      description={
        <>
          Elegí el nombre con el que el bot se presenta. Si lo dejás vacío, se presenta como “el asistente de{' '}
          {org.shortName ?? org.name}”. Vale para todos los números que no tengan uno propio (Números → Asistente).
        </>
      }
    >
      <form onSubmit={handleSubmit}>
        <fieldset disabled={!canEdit} className="flex flex-col gap-4">
          <TextInput
            id="bot-name"
            label="Nombre del asistente"
            type="text"
            maxLength={60}
            placeholder="Ej: NICO (dejá vacío para no usar nombre)"
            leftSection={<Bot className="size-4" />}
            value={botName}
            onChange={e => setBotName(e.target.value)}
            inputWrapperOrder={['label', 'input', 'description', 'error']}
            description={
              <>
                Vista previa: <span className="text-ink">{preview}</span>
              </>
            }
          />
          <TextInput
            id="staff-names"
            label="Personas de la oficina"
            type="text"
            maxLength={200}
            placeholder="Ej: Mili, Milagros"
            value={staff}
            onChange={e => setStaff(e.target.value)}
            inputWrapperOrder={['label', 'input', 'description', 'error']}
            description="Separados por coma. Si un cliente le escribe a alguien por su nombre (“Hola Mili”), el bot le avisa a esa persona en Asuntos pendientes y sigue atendiendo al cliente."
          />
        </fieldset>
        <div className="mt-4">
          {canEdit ? (
            <Button type="submit" size="sm" disabled={!hasChanges} loading={updateConfig.isPending}>
              Guardar cambios
            </Button>
          ) : (
            <SuperAdminOnlyNote />
          )}
        </div>
      </form>
    </SettingsCard>
  )
}

const TABS = [
  { value: 'cuenta', label: 'Cuenta', icon: UserRound },
  { value: 'asistente', label: 'Asistente', icon: Bot },
  { value: 'marca', label: 'Logo', icon: ImageIcon },
  { value: 'horarios', label: 'Horarios', icon: Clock },
  { value: 'precios', label: 'Precios', icon: Tags },
  { value: 'coberturas', label: 'Coberturas', icon: ShieldCheck },
  { value: 'triunfo', label: 'Triunfo', icon: PlugZap },
] as const

const TAB_VALUES = TABS.map(tab => tab.value)

/** The Owner's Configuración is global (18/11/2026): what is each principal's stays with its SuperAdmins. */
const OWNER_TABS = TABS.filter(tab => tab.value === 'cuenta' || tab.value === 'marca' || tab.value === 'triunfo')
const OWNER_TAB_VALUES = OWNER_TABS.map(tab => tab.value)

/** The tab strip of both Configuraciones; `data-help` per tab, for the guided tours. */
function SettingsTabList({ tabs }: { tabs: readonly (typeof TABS)[number][] }) {
  return (
    <Tabs.List className="flex-wrap">
      {tabs.map(item => (
        <Tabs.Tab
          key={item.value}
          value={item.value}
          data-help={`config-${item.value}`}
          leftSection={<item.icon className="size-4" />}
          fz={13}
        >
          {item.label}
        </Tabs.Tab>
      ))}
    </Tabs.List>
  )
}

/** Whether the panel lists inactive and Triunfo-blocked codes (Mi red, Usuarios › Productores, the filters). */
function HiddenCodesCard() {
  const [show, setShow] = useShowHiddenCodes()
  return (
    <SettingsCard
      title="Códigos de productor"
      description="Los códigos inactivos y los que Triunfo bloqueó (no admiten pólizas nuevas, renovaciones ni endosos) no se muestran en Mi red, en Usuarios ni en los filtros. Se recuerda en este navegador."
    >
      <Checkbox
        size="xs"
        checked={show}
        onChange={event => setShow(event.currentTarget.checked)}
        label="Mostrar códigos inactivos y bloqueados"
      />
    </SettingsCard>
  )
}

/** An Owner's own logo: its own principal's, whatever principal it is working in. */
function OwnerLogoCard() {
  const { homePrincipalId } = useActingPrincipal()
  const { data: home } = useHomeProfile(homePrincipalId)
  const { upload, remove } = useOwnLogo(homePrincipalId ?? undefined)
  return (
    <SettingsCard
      title="Tu logo"
      description={
        <>
          El de tu organización{home?.organization ? ` (${home.organization.displayName})` : ''}: se ve en el panel y en
          la credencial que se imprime para sus asegurados. PNG, JPG o WebP de hasta 2 MB; se guarda en un cuadrado. El
          logo de cada principal lo carga su SuperAdmin.
        </>
      }
    >
      {home ? (
        <LogoUploader brand={brandOf(home.organization, home.role)} upload={upload} remove={remove} canEdit />
      ) : (
        <Skeleton h={96} radius="md" />
      )}
    </SettingsCard>
  )
}

/** The Owner's Configuración: its account, its logo and the web-service user of its zones. No principal involved. */
function OwnerSettingsView() {
  const [tab, setTab] = useUrlTab(OWNER_TAB_VALUES, 'cuenta')
  return (
    <PageContainer>
      <PageHeader
        title="Configuración"
        icon={Settings}
        description="Tu cuenta, tu logo y el usuario web service de tus zonas. El asistente, los horarios, los precios, las coberturas y el acceso a Triunfo de cada principal los configura su SuperAdmin."
      />

      <Tabs
        value={tab}
        onChange={value => value && setTab(value as (typeof OWNER_TAB_VALUES)[number])}
        keepMounted={false}
      >
        <SettingsTabList tabs={OWNER_TABS} />

        <Tabs.Panel value="cuenta" pt="lg">
          <Stack gap="md">
            <MyAccountSection />
            <HiddenCodesCard />
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="marca" pt="lg">
          <OwnerLogoCard />
        </Tabs.Panel>

        <Tabs.Panel value="triunfo" pt="lg">
          <TriunfoWsSection />
        </Tabs.Panel>
      </Tabs>
    </PageContainer>
  )
}

/** The organization's logo: the panel's sidebar and the printable policy card. Only the SuperAdmin changes it. */
function LogoCard({ canEdit }: { canEdit: boolean }) {
  const brand = usePanelBrand()
  const { upload, remove } = useOwnLogo()
  return (
    <SettingsCard
      title="Logo de la organización"
      description="Se ve en el panel y en la credencial que se imprime para los asegurados. PNG, JPG o WebP de hasta 2 MB; se guarda en un cuadrado. Sin logo se muestran las iniciales."
    >
      <Stack gap="sm">
        <LogoUploader brand={brand} upload={upload} remove={remove} canEdit={canEdit} />
        {!canEdit && <SuperAdminOnlyNote />}
      </Stack>
    </SettingsCard>
  )
}

function FormSkeleton() {
  return (
    <Paper withBorder radius="md" className="max-w-xl">
      <PanelState kind="loading" bare />
    </Paper>
  )
}

export function SettingsView() {
  const { isOwner } = useRole()
  return isOwner ? <OwnerSettingsView /> : <PrincipalSettingsView />
}

/** A principal's Configuración: SuperAdmin and Admin. */
function PrincipalSettingsView() {
  const { data: profile } = useProfile()
  const tenantEnabled = useTenantQueriesEnabled()
  const { data: config } = useProducerConfig(tenantEnabled)
  const { canManageOrg, isAdmin } = useRole()
  // Only the SuperAdmin changes what applies to every number; a branch's admin changes their own number's
  // (from 28/10 to 10/11 any admin could, and branches saved their own data as the whole organization's).
  const canEditOrg = canManageOrg
  const [tab, setTab] = useUrlTab(TAB_VALUES, 'cuenta')

  const organizationAssistant = config ? (
    <Stack gap="md">
      {canManageOrg && <OwnNumberHint />}
      <BotConfigForm
        key={`${config.botName ?? ''}|${(config.staffNames ?? []).join(',')}`}
        initialName={config.botName ?? ''}
        initialStaff={config.staffNames ?? []}
        org={{
          name: profile?.organization?.displayName ?? 'tu productora',
          shortName: profile?.organization?.shortName ?? null,
        }}
        canEdit={canEditOrg}
      />
      <BotProfileSection canEdit={canEditOrg} />
      <DocumentSettingsSection canEdit={canEditOrg} />
    </Stack>
  ) : (
    <FormSkeleton />
  )

  return (
    <PageContainer>
      <PageHeader
        title="Configuración"
        icon={Settings}
        description="Gestioná tu cuenta, el asistente de WhatsApp, los horarios de atención y los precios."
      />

      <Tabs value={tab} onChange={value => value && setTab(value as (typeof TAB_VALUES)[number])} keepMounted={false}>
        <SettingsTabList tabs={TABS} />

        <Tabs.Panel value="cuenta" pt="lg">
          <Stack gap="md">
            <MyAccountSection />
            {canManageOrg && <HiddenCodesCard />}
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="asistente" pt="lg">
          {isAdmin ? <OwnNumberSettings fallback={organizationAssistant} /> : organizationAssistant}
        </Tabs.Panel>

        <Tabs.Panel value="marca" pt="lg">
          <LogoCard canEdit={canManageOrg} />
        </Tabs.Panel>

        <Tabs.Panel value="horarios" pt="lg">
          <Stack gap="md">
            {isAdmin && <OrganizationOnlyHint what="El horario y los feriados de tu número" />}
            <BusinessHoursSection canEdit={canEditOrg} />
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="coberturas" pt="lg">
          <Stack gap="md">
            {isAdmin && <OrganizationOnlyHint what="Qué coberturas ofrece tu número, cuál recomienda y en qué orden" />}
            <CoverageSettingsSection canEdit={canEditOrg} />
            <MotoCoverageSettingsSection canEdit={canEditOrg} />
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="precios" pt="lg">
          <PricingPlansSection canEdit={canEditOrg} />
        </Tabs.Panel>

        <Tabs.Panel value="triunfo" pt="lg">
          <Stack gap="md">
            <TriunfoSettingsSection canEdit={canEditOrg} />
            <TriunfoCodeCredentialsSection manager={canManageOrg} />
          </Stack>
        </Tabs.Panel>
      </Tabs>
    </PageContainer>
  )
}
