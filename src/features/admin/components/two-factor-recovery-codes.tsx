'use client'

import { useState } from 'react'
import { Copy, Download, TriangleAlert } from 'lucide-react'
import { toast } from 'sonner'
import { Alert, Button, Checkbox, Group, Paper } from '@mantine/core'
import { saveBlob } from '@/lib/download'
import { copyToClipboard } from '../lib/clipboard'
import { RECOVERY_CODES_FILE_NAME, recoveryCodesText } from '../lib/two-factor'

interface TwoFactorRecoveryCodesProps {
  email: string
  codes: string[]
  onDone: () => void
}

/** The 10 recovery codes right after turning 2FA on: the only time the panel can show them. */
export function TwoFactorRecoveryCodes({ email, codes, onDone }: TwoFactorRecoveryCodesProps) {
  const [saved, setSaved] = useState(false)
  const text = recoveryCodesText(email, codes)

  const copy = async () => {
    if (await copyToClipboard(text)) toast.success('Códigos copiados')
    else toast.error('No se pudieron copiar. Descargalos o anotalos a mano.')
  }

  const download = () => saveBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), RECOVERY_CODES_FILE_NAME)

  return (
    <div className="flex flex-col gap-4">
      <Alert variant="light" color="yellow" radius="md" icon={<TriangleAlert className="size-4" />}>
        Es la única vez que los vas a ver. Cada código sirve una sola vez para entrar si no tenés el teléfono a mano:
        copialos o descargalos y guardalos en un lugar seguro.
      </Alert>

      <Paper withBorder radius="md" px="md" py="sm" className="bg-canvas">
        <ol className="grid grid-cols-2 gap-x-4 gap-y-2 font-mono text-[14px] tracking-wider text-foreground tabular-nums">
          {codes.map((code, index) => (
            <li key={code} className="flex items-baseline gap-2">
              <span className="w-5 text-right text-[11px] text-muted-foreground">{index + 1}.</span>
              <span>{code}</span>
            </li>
          ))}
        </ol>
      </Paper>

      <Group gap="xs">
        <Button type="button" variant="default" leftSection={<Copy className="size-4" />} onClick={() => void copy()}>
          Copiar
        </Button>
        <Button type="button" variant="default" leftSection={<Download className="size-4" />} onClick={download}>
          Descargar
        </Button>
      </Group>

      <Checkbox
        size="sm"
        checked={saved}
        onChange={e => setSaved(e.currentTarget.checked)}
        label="Ya guardé mis códigos de recuperación."
      />

      <Button type="button" fullWidth disabled={!saved} onClick={onDone}>
        Listo
      </Button>
    </div>
  )
}
