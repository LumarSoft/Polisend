'use client'

import type { CSSProperties } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Check, Pointer, Sparkles, X } from 'lucide-react'
import { ActionIcon, Button, Group, Paper, Text } from '@mantine/core'
import { cn } from '@/lib/utils'

interface GuideCardProps {
  /** What the guide is about ("Novedad en Whatsapp"). */
  heading: string
  title: string
  text?: string | null
  /** 0-based. */
  index: number
  total: number
  /** The step moves on when the person taps the ringed element: no "Siguiente" button. */
  waitsForTap?: boolean
  onBack?: () => void
  onNext?: () => void
  onClose?: () => void
  className?: string
  style?: CSSProperties
}

/**
 * One step of an improvement's guide: a thin bar that fills as the steps go by, the step's headline and
 * text, dots and the buttons to move. The overlay places it next to the ringed element; the editor shows
 * it as a preview.
 */
export function GuideCard({
  heading,
  title,
  text,
  index,
  total,
  waitsForTap = false,
  onBack,
  onNext,
  onClose,
  className,
  style,
}: GuideCardProps) {
  const reduced = useReducedMotion()
  const isLast = index === total - 1

  return (
    <Paper
      role="dialog"
      aria-live="polite"
      aria-label={heading}
      style={style}
      withBorder
      radius="md"
      shadow="xl"
      className={cn('overflow-hidden bg-popover text-popover-foreground', className)}
    >
      <div className="h-1 bg-secondary">
        <motion.div
          className="h-full rounded-r-full bg-ember"
          initial={false}
          animate={{ width: `${((index + 1) / total) * 100}%` }}
          transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 160, damping: 24 }}
        />
      </div>

      <div className="p-3.5">
        <Group gap={8} wrap="nowrap">
          <Text component="span" fz={12} fw={600} c="violet" className="inline-flex min-w-0 items-center gap-1.5">
            <Sparkles className="size-3.5 shrink-0" />
            <span className="truncate">{heading}</span>
          </Text>
          <Text component="span" size="xs" c="dimmed" ml="auto" className="shrink-0 font-mono tabular-nums">
            {index + 1} de {total}
          </Text>
          {onClose && (
            <ActionIcon
              variant="subtle"
              color="gray"
              size="sm"
              onClick={onClose}
              aria-label="Cerrar el paso a paso"
              className="-my-1 -mr-1 shrink-0"
            >
              <X className="size-3.5" />
            </ActionIcon>
          )}
        </Group>

        <motion.div
          key={index}
          initial={reduced ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        >
          <Text component="h3" fz={15} fw={600} mt={10} className="leading-snug text-pretty">
            {title}
          </Text>
          {text && (
            <Text size="sm" c="dimmed" mt={4} className="leading-relaxed text-pretty">
              {text}
            </Text>
          )}
        </motion.div>

        <div className="mt-3.5 flex min-h-8 items-center gap-2">
          {total > 1 && (
            <div className="flex items-center gap-1" aria-hidden>
              {Array.from({ length: total }, (_, i) => (
                <motion.span
                  key={i}
                  initial={false}
                  animate={{ width: i === index ? 18 : 6 }}
                  transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 300, damping: 26 }}
                  className={cn('h-1.5 rounded-full', i <= index ? 'bg-ember' : 'bg-line-strong')}
                />
              ))}
            </div>
          )}
          <Group gap={6} ml="auto" wrap="nowrap">
            {index > 0 && onBack && (
              <Button
                variant="subtle"
                color="gray"
                size="xs"
                onClick={onBack}
                leftSection={<ArrowLeft className="size-3.5" />}
              >
                Atrás
              </Button>
            )}
            {waitsForTap ? (
              <Text component="span" size="xs" fw={500} c="violet" pl={4} className="flex items-center gap-1.5">
                <Pointer className="size-3.5 motion-safe:animate-bounce" />
                Tocá donde está marcado
              </Text>
            ) : (
              onNext && (
                <Button
                  size="xs"
                  onClick={onNext}
                  leftSection={isLast ? <Check className="size-3.5" /> : undefined}
                  rightSection={isLast ? undefined : <ArrowRight className="size-3.5" />}
                >
                  {isLast ? 'Listo' : 'Siguiente'}
                </Button>
              )
            )}
          </Group>
        </div>
      </div>
    </Paper>
  )
}
