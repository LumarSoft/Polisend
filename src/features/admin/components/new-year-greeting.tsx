'use client'

import { Button, Text } from '@mantine/core'
import { useNewYearGreeting } from '../hooks/use-new-year-greeting'
import { NewYearConfetti } from './new-year-confetti'
import { Modal } from './panel-modal'

/** The New Year greeting, on entering the panel. The novedades wait until it is closed. */
export function NewYearGreeting() {
  const { open, close } = useNewYearGreeting()

  return (
    <Modal.Root
      opened={open}
      onClose={close}
      centered
      size={400}
      transitionProps={{ transition: 'pop', duration: 300 }}
    >
      <Modal.Overlay backgroundOpacity={0.35} blur={8} />
      <Modal.Content radius="lg">
        <Modal.Body p={0}>
          <div className="relative overflow-hidden px-6 pt-14 pb-6 text-center">
            <NewYearConfetti />
            <p className="font-mono text-5xl font-semibold tracking-tight text-ember tabular-nums">2027</p>
            <Modal.Title fz={20} fw={600} mt="md">
              ¡Feliz año nuevo!
            </Modal.Title>
            <Text size="sm" c="dimmed" mt={6} className="text-balance">
              Gracias por trabajar con Polisend. Te deseamos un gran 2027.
            </Text>
            <Button data-autofocus onClick={close} fullWidth size="sm" mt="lg" className="touch:h-[44px]">
              Continuar
            </Button>
          </div>
        </Modal.Body>
      </Modal.Content>
    </Modal.Root>
  )
}
