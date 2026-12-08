'use client'

import { useState } from 'react'
import { ShieldCheck, ShieldOff } from 'lucide-react'
import { Badge, Button, Group, Paper, Text } from '@mantine/core'
import { useTwoFactorEnrollment } from '../hooks/use-two-factor-enrollment'
import { AUTHENTICATOR_APPS, LOST_PHONE_HELP } from '../lib/two-factor'
import { TwoFactorDisableDialog } from './two-factor-disable-dialog'
import { TwoFactorEnableDialog } from './two-factor-enable-dialog'

interface TwoFactorCardProps {
  email: string
  enabled: boolean
}

/** Mi cuenta › Verificación en dos pasos: optional for every role, turned on and off by the account itself. */
export function TwoFactorCard({ email, enabled }: TwoFactorCardProps) {
  const enrollment = useTwoFactorEnrollment()
  const [enableOpen, setEnableOpen] = useState(false)
  const [disableOpen, setDisableOpen] = useState(false)

  const openEnable = () => {
    enrollment.start()
    setEnableOpen(true)
  }

  return (
    <Paper withBorder radius="md" p="md" maw={576} className="flex flex-col gap-4">
      <div>
        <Group gap={10}>
          <Text component="h2" fz={14} fw={600}>
            Verificación en dos pasos
          </Text>
          {enabled ? (
            <Badge variant="light" color="green" size="sm" radius="sm" leftSection={<ShieldCheck className="size-3" />}>
              Activa
            </Badge>
          ) : (
            <Badge variant="light" color="gray" size="sm" radius="sm" leftSection={<ShieldOff className="size-3" />}>
              Desactivada
            </Badge>
          )}
        </Group>
        <Text size="sm" c="dimmed" mt={4}>
          {enabled
            ? 'Cada vez que entrás, además de tu contraseña, el panel te pide el código de 6 números de tu app de autenticación.'
            : 'Sumá un código de 6 números que genera una app en tu teléfono, además de tu contraseña. Es opcional y protege tu cuenta aunque alguien conozca tu contraseña.'}
        </Text>
      </div>
      <div className="flex flex-col gap-2.5 text-[13px] leading-relaxed text-muted-foreground">
        <p>
          Sirve cualquier app de autenticación, por ejemplo {AUTHENTICATOR_APPS.slice(0, -1).join(', ')} o{' '}
          {AUTHENTICATOR_APPS[AUTHENTICATOR_APPS.length - 1]}.
        </p>
        <p>{LOST_PHONE_HELP}</p>
      </div>
      <div>
        {enabled ? (
          <Button type="button" variant="default" onClick={() => setDisableOpen(true)}>
            Desactivar
          </Button>
        ) : (
          <Button type="button" onClick={openEnable}>
            Activar
          </Button>
        )}
      </div>

      {/* Both stay mounted: turning 2FA on refreshes the profile while the recovery codes are still on screen. */}
      <TwoFactorEnableDialog email={email} enrollment={enrollment} open={enableOpen} onOpenChange={setEnableOpen} />
      <TwoFactorDisableDialog open={disableOpen} onOpenChange={setDisableOpen} />
    </Paper>
  )
}
