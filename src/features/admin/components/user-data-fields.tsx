'use client'

import { useState } from 'react'
import { Copy, Eye, EyeOff, KeyRound, Mail, MailCheck, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { ActionIcon, Button, Paper, PasswordInput, Text, TextInput } from '@mantine/core'
import { generatePassword, MIN_PASSWORD_LENGTH } from '../lib/network-users'
import { copyToClipboard } from '../lib/clipboard'

/**
 * How the form handles the password:
 * - `optional`: a new account; empty = the person gets an invitation by mail to choose it.
 * - `change`: an existing account; empty = it keeps its password.
 * - `invitation`: the Developer creating an account. It never chooses a password: no field, the account is invited.
 * - `link`: the Developer editing an account. No field either: the person chooses it with a mailed link.
 */
export type PasswordMode = 'optional' | 'change' | 'invitation' | 'link'

/** Why the Developer never gets a password field (decision of 17/11). */
const NO_PASSWORD_REASON = 'Polisend nunca elige ni ve contraseñas; la persona la elige con el enlace.'

interface PasswordFieldProps {
  id: string
  value: string
  onChange: (value: string) => void
  placeholder: string
}

/** A password input with "Generar" (a random one, shown) and "Copiar", to hand it over to the person. */
export function PasswordField({ id, value, onChange, placeholder }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false)

  const generate = () => {
    onChange(generatePassword())
    setVisible(true)
  }

  const copy = async () => {
    if (await copyToClipboard(value)) toast.success('Contraseña copiada')
    else toast.error('No se pudo copiar: seleccionala y copiala a mano.')
  }

  return (
    <div className="flex gap-2">
      <PasswordInput
        id={id}
        autoComplete="new-password"
        minLength={MIN_PASSWORD_LENGTH}
        placeholder={placeholder}
        leftSection={<KeyRound className="size-4" />}
        visible={visible}
        onVisibilityChange={setVisible}
        visibilityToggleFocusable
        visibilityToggleButtonProps={{ 'aria-label': visible ? 'Ocultar contraseña' : 'Mostrar contraseña' }}
        visibilityToggleIcon={({ reveal }) => (reveal ? <EyeOff className="size-4" /> : <Eye className="size-4" />)}
        className="flex-1"
        value={value}
        onChange={e => onChange(e.target.value)}
      />
      <Button type="button" variant="default" leftSection={<Sparkles className="size-4" />} onClick={generate}>
        Generar
      </Button>
      <ActionIcon
        type="button"
        variant="default"
        size={36}
        onClick={copy}
        disabled={!value}
        aria-label="Copiar contraseña"
      >
        <Copy className="size-4" />
      </ActionIcon>
    </div>
  )
}

interface UserDataFieldsProps {
  idPrefix: string
  name: string
  onNameChange: (value: string) => void
  email: string
  onEmailChange: (value: string) => void
  password: string
  onPasswordChange: (value: string) => void
  passwordMode: PasswordMode
  /**
   * The Developer editing an account: the e-mail is shown, not editable. With a reset link to an address of its own
   * the platform could log in as the person; the person changes it in Mi cuenta, or whoever manages its principal.
   */
  emailReadOnly?: boolean
}

/** "Datos": name, e-mail and password of a SuperAdmin or Admin (the user form and the guided productor onboarding). */
export function UserDataFields({
  idPrefix,
  name,
  onNameChange,
  email,
  onEmailChange,
  password,
  onPasswordChange,
  passwordMode,
  emailReadOnly = false,
}: UserDataFieldsProps) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextInput
          id={`${idPrefix}-name`}
          label={
            <>
              Nombre{' '}
              <Text span c="dimmed" inherit fw={400}>
                (como lo llaman en la oficina)
              </Text>
            </>
          }
          maxLength={80}
          placeholder="Funes"
          value={name}
          onChange={e => onNameChange(e.target.value)}
        />
        <TextInput
          id={`${idPrefix}-email`}
          label="Correo electrónico"
          type="email"
          required={!emailReadOnly}
          withAsterisk={false}
          readOnly={emailReadOnly}
          description={
            emailReadOnly
              ? 'Polisend no cambia el correo de una cuenta: lo cambia la persona en Mi cuenta, o quien administra su principal.'
              : undefined
          }
          descriptionProps={{ id: `${idPrefix}-email-note` }}
          inputWrapperOrder={['label', 'input', 'description', 'error']}
          autoComplete="off"
          placeholder="nombre@gmail.com"
          leftSection={<Mail className="size-4" />}
          classNames={emailReadOnly ? { input: 'bg-secondary/40 text-muted-foreground' } : undefined}
          value={email}
          onChange={e => onEmailChange(e.target.value)}
        />
      </div>

      {passwordMode === 'invitation' || passwordMode === 'link' ? (
        <Paper withBorder radius="md" p="sm" className="flex items-start gap-2.5 bg-secondary/40">
          <MailCheck className="mt-0.5 size-4 shrink-0 text-ember-2" />
          <Text size="xs" c="dimmed">
            {NO_PASSWORD_REASON}{' '}
            {passwordMode === 'invitation'
              ? 'Le llega un correo con un enlace para elegir la suya: vence en 72 horas y sirve una sola vez.'
              : 'Si no puede entrar, mandale un enlace para elegir una contraseña nueva.'}
          </Text>
        </Paper>
      ) : (
        <div className="flex flex-col gap-1">
          <Text component="label" htmlFor={`${idPrefix}-password`} size="sm" fw={500}>
            {passwordMode === 'change' ? 'Contraseña nueva' : 'Contraseña'}{' '}
            <Text span c="dimmed" inherit fw={400}>
              (opcional)
            </Text>
          </Text>
          <PasswordField
            id={`${idPrefix}-password`}
            value={password}
            onChange={onPasswordChange}
            placeholder={passwordMode === 'change' ? 'Dejala vacía para no cambiarla' : 'Vacía = le mandamos un enlace'}
          />
          <Text size="xs" c="dimmed">
            {passwordMode === 'change'
              ? `Mínimo ${MIN_PASSWORD_LENGTH} caracteres. Al cambiarla se cierran sus sesiones abiertas.`
              : `Si la escribís, mínimo ${MIN_PASSWORD_LENGTH} caracteres: pasásela vos.`}
          </Text>
        </div>
      )}
    </div>
  )
}
