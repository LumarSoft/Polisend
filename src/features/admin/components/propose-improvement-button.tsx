'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Lightbulb } from 'lucide-react'
import { Button, Text, Tooltip } from '@mantine/core'
import { cn } from '@/lib/utils'
import { ProposalForm } from './proposals-board'
import { Modal } from './panel-modal'

/**
 * "Proponer mejora" in the panel's top bar, on every screen. The board lives
 * in Ayuda → Mejoras → Propuestas and few people found it: here the form opens
 * in place, and the proposal says which screen it was sent from.
 */
export function ProposeImprovementButton({ screen, className }: { screen: string; className?: string }) {
  const [open, setOpen] = useState(false)
  const router = useRouter()

  return (
    <>
      <Tooltip label="Proponer una mejora" classNames={{ tooltip: 'sm:hidden' }}>
        <Button
          type="button"
          data-help="proponer-mejora"
          onClick={() => setOpen(true)}
          variant="default"
          size="sm"
          radius="xl"
          px={10}
          fw={500}
          leftSection={<Lightbulb className="size-4" />}
          classNames={{ section: 'max-sm:m-0' }}
          className={cn('shrink-0 text-[12.5px] text-ink-3 hover:text-ember-2', className)}
        >
          <span className="hidden sm:inline">Proponer mejora</span>
          <span className="sr-only sm:hidden">Proponer una mejora</span>
        </Button>
      </Tooltip>
      <Modal
        opened={open}
        onClose={() => setOpen(false)}
        centered
        size={520}
        title={
          <Text fw={600} className="flex items-center gap-2">
            <Lightbulb className="size-4 text-ember-2" /> Proponer una mejora
          </Text>
        }
      >
        <Text size="sm" c="dimmed" mb="md">
          ¿Algo que te haría el trabajo más fácil o que no anda como esperabas? Contanos y lo vemos. La propuesta la ve
          toda tu oficina en Mejoras.
        </Text>
        <ProposalForm
          bare
          screen={screen}
          onCreated={() => setOpen(false)}
          toastAction={{ label: 'Ver propuestas', onClick: () => router.push('/admin/mejoras?tab=propuestas') }}
        />
      </Modal>
    </>
  )
}
