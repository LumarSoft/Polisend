'use client'

import Link from 'next/link'
import { useQueryClient } from '@tanstack/react-query'
import { Compass } from 'lucide-react'
import { Button, Group } from '@mantine/core'
import { PageContainer, PanelState } from './panel-ui'

export interface ScreenErrorProps {
  error: unknown
  /** Next's: asks the server for the screen again and draws it. */
  retry: () => void
}

/** The code Next gives an error of the server, to look it up in its logs. */
function digestOf(error: unknown): string | null {
  return typeof error === 'object' && error !== null && 'digest' in error ? String(error.digest) : null
}

/**
 * A screen that could not be drawn. «Recargar» is for the panel left open while a new version went out: the parts it asks
 * for are no longer there, and trying again cannot find them.
 */
export function ScreenError({ error, retry }: ScreenErrorProps) {
  const queryClient = useQueryClient()
  const digest = digestOf(error)

  const tryAgain = () => {
    // The answer that broke it may be the one kept: the screens off the page (this one among them) ask for theirs again.
    queryClient.removeQueries({ type: 'inactive' })
    retry()
  }

  return (
    <PageContainer width="narrow">
      <PanelState
        kind="error"
        title="No pudimos mostrar esta pantalla"
        hint={
          <>
            El problema es del panel, no de lo que hiciste. Probá de nuevo; si sigue igual, recargá la página.
            {digest && <span className="mt-1 block font-mono text-[12px]">Código {digest}</span>}
          </>
        }
        action={
          <Group gap="xs" justify="center">
            <Button size="xs" onClick={tryAgain}>
              Reintentar
            </Button>
            <Button size="xs" variant="default" onClick={() => window.location.reload()}>
              Recargar la página
            </Button>
          </Group>
        }
      />
    </PageContainer>
  )
}

/** An address of the panel that is no screen. */
export function ScreenNotFound() {
  return (
    <PageContainer width="narrow">
      <PanelState
        kind="empty"
        icon={Compass}
        title="No encontramos esta pantalla"
        hint="Puede que el enlace esté mal escrito o que la pantalla haya cambiado de lugar. Las que podés usar están en el menú."
        action={
          <Button size="xs" component={Link} href="/admin">
            Ir a Inicio
          </Button>
        }
      />
    </PageContainer>
  )
}
