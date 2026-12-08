'use client'

import { Paper, Stack, Text } from '@mantine/core'
import { useSaveTriunfoCredential, useTriunfoCredential } from '../hooks/use-triunfo-credential'
import { SuperAdminOnlyNote } from './super-admin-only-note'
import { TriunfoCredentialForm, TriunfoCredentialStatusView } from './triunfo-credential-form'
import { PanelState } from './panel-ui'

/**
 * The organization's own Triunfo web-service access, loaded by its SuperAdmin:
 * nobody else has to be told the password, and it is hashed in the browser.
 */
export function TriunfoSettingsSection({ canEdit }: { canEdit: boolean }) {
  const { data: status, isLoading, isError } = useTriunfoCredential(canEdit)
  const save = useSaveTriunfoCredential()

  return (
    <Paper withBorder radius="md" p="md" className="max-w-3xl">
      <Text component="h2" fz={14} fw={600}>
        Acceso a Triunfo
      </Text>
      <Text fz={13} c="dimmed" mt={4}>
        El usuario con el que se cotiza, se sincroniza la cartera y se bajan los documentos de tu organización. Cargalo
        vos: nadie más necesita conocer la contraseña. Si la cambiás en TriunfoNet, cargá la nueva acá.
      </Text>
      <Stack gap="md" mt="md">
        {!canEdit && <SuperAdminOnlyNote />}
        {canEdit && isLoading && <PanelState kind="loading" bare />}
        {canEdit && isError && <PanelState kind="error" title="No se pudo cargar el acceso a Triunfo." bare />}
        {canEdit && status && (
          <>
            <TriunfoCredentialStatusView status={status} audience="office" />
            <TriunfoCredentialForm status={status} save={save} />
          </>
        )}
      </Stack>
    </Paper>
  )
}
