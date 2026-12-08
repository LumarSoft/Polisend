import { ShieldAlert, TriangleAlert } from 'lucide-react'
import { Alert, Badge, Stack, Text } from '@mantine/core'
import { cn } from '@/lib/utils'
import type { ClaimCoverageCheck, CoverageIssue } from '@/services/siniestros.service'

const LEVEL_META: Record<
  CoverageIssue['level'],
  { eyebrow: string; badge: string; color: 'red' | 'yellow'; Icon: typeof ShieldAlert }
> = {
  danger: {
    eyebrow: 'Sin cobertura a la fecha del hecho',
    badge: 'Sin cobertura',
    color: 'red',
    Icon: ShieldAlert,
  },
  warning: {
    eyebrow: 'Revisar la cobertura',
    badge: 'Revisar cobertura',
    color: 'yellow',
    Icon: TriangleAlert,
  },
}

/**
 * Whether the claim's policy covered the day of the incident, as the API
 * worked it out from the cartera: red for what Triunfo states (cancelled,
 * outside the policy's dates), amber for what the office has to confirm
 * (installments that read as unpaid, cover under another policy). Nothing is
 * shown for a claim with no issues, or from an API that does not send the check.
 */
export function ClaimCoverageBanner({ check }: { check?: ClaimCoverageCheck | null }) {
  if (!check || check.issues.length === 0) return null
  return (
    <Stack gap="xs" data-help="siniestro-cobertura">
      {check.issues.map(issue => {
        const meta = LEVEL_META[issue.level]
        return (
          <Alert
            key={issue.code}
            role={issue.level === 'danger' ? 'alert' : 'status'}
            variant="light"
            color={meta.color}
            radius="md"
            icon={<meta.Icon className="size-4" aria-hidden />}
          >
            <Text size="xs" fw={600} tt="uppercase" lts="0.06em" opacity={0.8}>
              {meta.eyebrow}
            </Text>
            <Text size="sm" fw={600} mt={2}>
              {issue.title}
            </Text>
            <Text size="sm" mt={4}>
              {issue.detail}
            </Text>
          </Alert>
        )
      })}
    </Stack>
  )
}

/** The same check in one pill, for the claims list; the tooltip says what was found. */
export function ClaimCoverageBadge({ check, className }: { check?: ClaimCoverageCheck | null; className?: string }) {
  if (!check || check.level === 'ok' || check.issues.length === 0) return null
  const meta = LEVEL_META[check.level]
  return (
    <Badge
      title={check.issues.map(issue => issue.title).join(' · ')}
      variant="light"
      color={meta.color}
      size="sm"
      radius="sm"
      tt="none"
      fw={500}
      leftSection={<meta.Icon className="size-3 shrink-0" aria-hidden />}
      className={cn('shrink-0', className)}
    >
      {meta.badge}
    </Badge>
  )
}
