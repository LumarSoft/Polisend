'use client'

import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowRightLeft, Info, MailCheck, Send, ShieldOff } from 'lucide-react'
import { toast } from 'sonner'
import { Alert, Button, Group, Loader, Text } from '@mantine/core'
import type { NetworkUser, NetworkUserRole } from '@/types/api/hierarchy'
import type { ZoneKey } from '../lib/network'
import { useNetworkUserForm, type NetworkUserFormState, type SavedResult } from '../hooks/use-network-user-form'
import { ROLES, roleLabel } from '../lib/roles'
import {
  CodesPicker,
  FixedPrincipal,
  NewPrincipalFields,
  PrincipalCodesPreview,
  PrincipalModeSwitch,
  GroupsPicker,
  PrincipalPicker,
  RoleCards,
  ZonePicker,
} from './user-access-fields'
import type { AccountAccessAction } from '../hooks/use-account-access'
import { AccountAccessDialog } from './account-access-dialog'
import { PanelState } from './panel-ui'
import { UserDataFields } from './user-data-fields'
import { Modal } from './panel-modal'

interface UserFormDialogProps {
  /** Null = "Nuevo usuario". */
  user: NetworkUser | null
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The principal a new user starts in: the list's filter or `?principal=`. */
  defaultPrincipalId: number | null
  /** The zone a new user starts in: the list's filter. */
  defaultZoneKey?: ZoneKey | null
  /** The role a new user starts with (Mi red's «Sin SuperAdmin · crear uno» asks for SuperAdmin); Admin by default. */
  defaultRole?: NetworkUserRole
  /** The SuperAdmin edits its principal's codes in the "Productores" tab of the same screen. */
  onEditCodes?: () => void
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <Text component="h3" fz={11} fw={500} tt="uppercase" lts="0.12em" c="dimmed">
        {title}
      </Text>
      {children}
    </section>
  )
}

function Note({ children }: { children: ReactNode }) {
  return (
    <Text size="xs" c="dimmed" className="flex items-start gap-2">
      <Info className="mt-0.5 size-3.5 shrink-0" />
      <span>{children}</span>
    </Text>
  )
}

/** "Principal" (SuperAdmin) or "Depende de" (Admin): which principal the account belongs to. */
function PrincipalSection({ form }: { form: NetworkUserFormState }) {
  const { fields, principal } = form
  const isAdminRole = fields.role === ROLES.admin

  if (form.principalFixed) {
    return (
      <FixedPrincipal
        principal={principal}
        name={form.principalLabel}
        note={form.isEdit ? 'Solo el equipo de Polisend pasa un usuario a otro principal' : 'Tu principal'}
      />
    )
  }
  const noZone = form.zoneKey === null

  return (
    <div className="flex flex-col gap-3">
      {form.isEdit && (
        <Note>Si lo pasás a otro principal, deja de ver el anterior y pierde los códigos que tenía ahí.</Note>
      )}
      {form.canCreatePrincipal && <PrincipalModeSwitch value={fields.principalMode} onChange={form.setPrincipalMode} />}
      {form.usingNewPrincipal ? (
        <NewPrincipalFields
          draft={fields.draft}
          onChange={form.setDraft}
          zones={form.zones}
          zoneRequired={form.isOwner}
        />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <ZonePicker zones={form.formZones} value={form.zoneKey} onChange={form.setZone} />
            <PrincipalPicker
              principals={form.selectablePrincipals}
              value={form.principalChoice}
              onChange={form.choosePrincipal}
              label={isAdminRole ? 'Depende de' : 'Principal'}
              disabled={noZone}
              withUngrouped={isAdminRole}
            />
          </div>
        </>
      )}
    </div>
  )
}

function CodesSection({ form, onEditCodes }: { form: NetworkUserFormState; onEditCodes?: () => void }) {
  const { fields, principal } = form

  if (form.groupSuperAdmin) {
    return (
      <Section title="Principales que administra">
        <GroupsPicker options={form.groupOptions} selected={form.groupIds} onToggle={form.toggleGroup} />
        <Note>
          Ve todos los productores de los principales que marques, también los que pases a ellos después. Sus usuarios y
          la configuración de la zona siguen a tu cargo.
        </Note>
      </Section>
    )
  }

  if (fields.role === ROLES.superAdmin) {
    if (form.usingNewPrincipal) {
      return <PrincipalCodesPreview codes={form.newPrincipalCodes.map(code => ({ code }))} />
    }
    if (!principal) return null
    const editCodes = form.isSuperAdmin
      ? onEditCodes && { onClick: onEditCodes }
      : form.isOwner
        ? { href: '/admin/red' }
        : { href: `/admin/organizaciones/${principal.id}` }
    return (
      <PrincipalCodesPreview codes={principal.codes.filter(code => code.isActive)} editCodes={editCodes || undefined} />
    )
  }

  if (!principal) return null
  return (
    <Section title={form.zoneGroups ? 'Productores que ve' : 'Códigos que ve'}>
      <CodesPicker
        options={form.codeOptions}
        selected={form.codeIds}
        onToggle={form.toggleCode}
        onCreate={form.createCode}
        creating={form.creatingCode}
        canCreate={!form.zoneGroups}
      />
      {form.zoneGroups && (
        <Note>Un Admin ve productores de un solo principal. Para varios, hacelo SuperAdmin de esos principales.</Note>
      )}
    </Section>
  )
}

function RestoreDialog({ form }: { form: NetworkUserFormState }) {
  const { fields } = form
  return (
    <Modal
      opened={form.restoreUserId !== null}
      onClose={() => form.cancelRestore()}
      closeOnClickOutside={!form.restoring}
      closeOnEscape={!form.restoring}
      withCloseButton={false}
      centered
      title={<Text fw={600}>Ese correo es de un usuario eliminado</Text>}
    >
      <div className="flex flex-col gap-2 text-sm text-muted-foreground">
        <span>
          Podés restaurar a <span className="font-medium text-foreground">{fields.email}</span> como{' '}
          {roleLabel(fields.role)} de <span className="font-medium text-foreground">{form.restorePrincipalName}</span>
          {fields.role === ROLES.admin ? ', con los códigos que marcaste' : ''}. No recupera nada de antes: ni el rol,
          ni los códigos, ni la verificación en dos pasos.
        </span>
        {form.restoreMayMiss && (
          <span>
            Solo vuelve si estaba en {form.restorePrincipalName}. Si era de otro principal, no cambia nada y te lo
            decimos.
          </span>
        )}
        <span>
          {fields.password && !form.isDeveloper
            ? 'Va a entrar con la contraseña que escribiste.'
            : 'No le ponemos contraseña: le mandamos un enlace a su correo para que elija la suya.'}
        </span>
        {form.platformNotice && <span>{form.platformNotice}</span>}
      </div>
      <Group justify="flex-end" gap="xs" mt="lg">
        <Button variant="default" onClick={() => form.cancelRestore()} disabled={form.restoring}>
          Cancelar
        </Button>
        <Button
          onClick={() => form.restore()}
          disabled={form.restoring}
          leftSection={form.restoring ? <Loader size={14} color="currentColor" /> : undefined}
        >
          {form.restoring ? 'Restaurando…' : 'Restaurar'}
        </Button>
      </Group>
    </Modal>
  )
}

function UserForm({
  user,
  defaultPrincipalId,
  defaultZoneKey,
  defaultRole,
  onEditCodes,
  onDone,
  onNestedChange,
}: {
  user: NetworkUser | null
  defaultPrincipalId: number | null
  defaultZoneKey?: ZoneKey | null
  defaultRole?: NetworkUserRole
  onEditCodes?: () => void
  onDone: () => void
  /** A confirmation is open over the form: Esc and a click outside close only that one. */
  onNestedChange: (nested: boolean) => void
}) {
  const saved = ({ title, description }: SavedResult) => {
    toast.success(title, description ? { description } : undefined)
    onDone()
  }
  const form = useNetworkUserForm({ user, defaultPrincipalId, defaultZoneKey, defaultRole, onSaved: saved })
  const [accessAction, setAccessAction] = useState<AccountAccessAction | null>(null)
  const { fields } = form

  const nested = form.restoreUserId !== null || accessAction !== null
  useEffect(() => {
    onNestedChange(nested)
  }, [nested, onNestedChange])
  useEffect(() => () => onNestedChange(false), [onNestedChange])

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    form.submit()
  }

  if (form.optionsLoading) {
    return <PanelState kind="loading" />
  }
  if (form.optionsError) {
    return <PanelState kind="error" bare title="No se pudo cargar tu red. Probá de nuevo." />
  }

  const passwordMode = form.isDeveloper ? (form.isEdit ? 'link' : 'invitation') : form.isEdit ? 'change' : 'optional'

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-4">
        <Section title="Datos">
          <UserDataFields
            idPrefix="network-user"
            name={fields.name}
            onNameChange={form.setName}
            email={fields.email}
            onEmailChange={form.setEmail}
            password={fields.password}
            onPasswordChange={form.setPassword}
            passwordMode={passwordMode}
            emailReadOnly={form.isEdit && form.isDeveloper}
          />
          {user && (
            <Group gap="xs">
              <Button
                type="button"
                variant="default"
                size="xs"
                leftSection={<Send className="size-3.5" />}
                onClick={() => setAccessAction('password-setup')}
              >
                Mandar enlace para elegir contraseña
              </Button>
              {user.twoFactorEnabled && !form.isSelf && (
                <Button
                  type="button"
                  variant="default"
                  size="xs"
                  leftSection={<ShieldOff className="size-3.5" />}
                  onClick={() => setAccessAction('reset-two-factor')}
                >
                  Reiniciar verificación en dos pasos
                </Button>
              )}
              <Text size="xs" c="dimmed">
                El enlace le llega a su correo actual.
              </Text>
            </Group>
          )}
        </Section>

        <Section title="Rol">
          <RoleCards
            value={fields.role}
            onChange={form.setRole}
            disabledNote={form.isSelf ? 'No podés cambiar tu propio rol.' : undefined}
          />
        </Section>

        <Section title={fields.role === ROLES.admin ? 'Depende de' : 'Principal'}>
          <PrincipalSection form={form} />
        </Section>

        <CodesSection form={form} onEditCodes={onEditCodes} />

        {(form.summary || form.credentialsNote || form.moveNote) && (
          <Alert variant="light" color="violet" radius="md" p="sm">
            <div className="flex flex-col gap-1.5">
              {form.summary && (
                <Text size="sm" fw={500}>
                  {form.summary}
                </Text>
              )}
              {form.moveNote && (
                <Text size="xs" className="flex items-start gap-2 text-ink-3">
                  <ArrowRightLeft className="mt-0.5 size-3.5 shrink-0" />
                  {form.moveNote}
                </Text>
              )}
              {form.credentialsNote && (
                <Text size="xs" className="flex items-start gap-2 text-ink-3">
                  <MailCheck className="mt-0.5 size-3.5 shrink-0" />
                  {form.credentialsNote}
                </Text>
              )}
              {form.platformNotice && (
                <Text size="xs" c="dimmed">
                  {form.platformNotice}
                </Text>
              )}
            </div>
          </Alert>
        )}

        {form.errorMessage && (
          <Text role="alert" size="sm" c="red">
            {form.errorMessage}
          </Text>
        )}
      </div>

      <Group justify="flex-end" gap="xs" p="md" className="border-t border-line-2 bg-secondary/40">
        <Button type="button" variant="default" onClick={onDone}>
          Cancelar
        </Button>
        <Button
          type="submit"
          disabled={form.saving}
          leftSection={form.saving ? <Loader size={14} color="currentColor" /> : undefined}
        >
          {form.saving ? 'Guardando…' : form.isEdit ? 'Guardar cambios' : 'Crear usuario'}
        </Button>
      </Group>

      <RestoreDialog form={form} />
      {user && (
        <AccountAccessDialog
          scope="network"
          action={accessAction ?? 'password-setup'}
          account={accessAction ? user : null}
          onClose={() => setAccessAction(null)}
        />
      )}
    </form>
  )
}

/** "Nuevo usuario" and "Editar usuario": the single form of plan §6.3, in one view. */
export function UserFormDialog({
  user,
  open,
  onOpenChange,
  defaultPrincipalId,
  defaultZoneKey,
  defaultRole,
  onEditCodes,
}: UserFormDialogProps) {
  const isEdit = user !== null
  // While a confirmation is open over the form (restore, password link, 2FA reset), Esc closes only that one.
  const [nested, setNested] = useState(false)
  return (
    <Modal
      opened={open}
      onClose={() => onOpenChange(false)}
      closeOnEscape={!nested}
      closeOnClickOutside={!nested}
      centered
      size={620}
      padding={0}
      title={
        <div>
          <Text fw={600}>{isEdit ? 'Editar usuario' : 'Nuevo usuario'}</Text>
          <Text size="sm" c="dimmed" mt={2}>
            {isEdit
              ? `${user.name || user.email} · ${user.principal.name}`
              : 'Sus datos, su rol y qué principal y códigos va a ver.'}
          </Text>
        </div>
      }
      classNames={{
        content: 'flex flex-col overflow-hidden',
        header: 'items-start border-b border-line-2 px-4 py-3',
        body: 'flex min-h-0 flex-1 flex-col',
      }}
    >
      {open && (
        <UserForm
          key={user?.id ?? 'new'}
          user={user}
          defaultPrincipalId={defaultPrincipalId}
          defaultZoneKey={defaultZoneKey}
          defaultRole={defaultRole}
          onEditCodes={
            onEditCodes &&
            (() => {
              onOpenChange(false)
              onEditCodes()
            })
          }
          onDone={() => onOpenChange(false)}
          onNestedChange={setNested}
        />
      )}
    </Modal>
  )
}
