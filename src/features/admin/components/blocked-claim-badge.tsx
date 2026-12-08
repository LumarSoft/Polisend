import { ShieldAlert } from 'lucide-react'
import { Badge } from '@mantine/core'
import { cn } from '@/lib/utils'
import { BLOCKED_CLAIM_LABELS, type BlockedClaimReason } from '@/types/api/novedades'

/**
 * A claim the bot refused to file and sent to the office: no policy in force, a
 * rejected payment or overdue installments. `compact` keeps only "Denuncia
 * frenada" (the reason stays in the tooltip) for tight rows like the chat list.
 */
export function BlockedClaimBadge({
  reason,
  compact = false,
  className,
}: {
  reason: BlockedClaimReason
  compact?: boolean
  className?: string
}) {
  const label = BLOCKED_CLAIM_LABELS[reason]
  return (
    <Badge
      title={label}
      variant="light"
      color="red"
      size="sm"
      radius="sm"
      tt="none"
      fw={500}
      leftSection={<ShieldAlert className="size-3 shrink-0" aria-hidden />}
      className={cn('shrink-0', className)}
    >
      {compact ? 'Denuncia frenada' : label}
    </Badge>
  )
}
