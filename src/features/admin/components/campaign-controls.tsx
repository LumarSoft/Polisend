import { Lightbulb, Lock, Users } from 'lucide-react'
import { toast } from 'sonner'
import { Badge, Group, Paper, Skeleton, Switch, Text } from '@mantine/core'
import { ApiError } from '@/lib/api-client'
import type { Campaign } from '@/types/api/campaigns'
import { useCampaignSettingsActions } from '../hooks/use-campaigns'
import { campaignReview, REVIEW_COLORS, REVIEW_LABELS } from '../lib/campaigns-format'

/** "Cómo funciona": who the campaign finds, when it writes again and what the office does, under the page's title. */
export function CampaignHowItWorks({ steps }: { steps: string[] }) {
  if (!steps.length) return null
  return (
    <Paper component="section" withBorder radius="md" p="md" mb="md">
      <Group gap={6} wrap="nowrap">
        <Lightbulb className="size-3.5 text-ember-2" />
        <Text component="h2" fz={14} fw={600}>
          Cómo funciona
        </Text>
      </Group>
      <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-4 text-[13px] leading-relaxed text-muted-foreground marker:text-faint">
        {steps.map(step => (
          <li key={step}>{step}</li>
        ))}
      </ul>
    </Paper>
  )
}

/** The campaign's on/off switch, with what it says next to it. */
export function CampaignSwitch({ campaign }: { campaign: Campaign }) {
  const { update } = useCampaignSettingsActions()
  const locked = !campaign.plan.included
  const busy = update.isPending && update.variables?.kind === campaign.kind

  const flip = (enabled: boolean) =>
    update.mutate(
      { kind: campaign.kind, data: { enabled } },
      {
        onSuccess: () =>
          toast.success(enabled ? `${campaign.label}: prendida` : `${campaign.label}: apagada`, {
            description: enabled && !campaign.ready ? 'Se puede enviar cuando Meta apruebe el mensaje.' : undefined,
          }),
        onError: error =>
          toast.error(
            error instanceof ApiError && error.status < 500 ? error.message : 'No se pudo cambiar la campaña',
          ),
      },
    )

  return (
    <Paper withBorder radius="md" px="sm" py={6}>
      <Group gap={10} wrap="nowrap">
        <Text size="sm" fw={500}>
          {campaign.enabled ? 'Prendida' : 'Apagada'}
        </Text>
        <Switch
          size="sm"
          checked={campaign.enabled}
          aria-label={`${campaign.enabled ? 'Apagar' : 'Prender'} ${campaign.label}`}
          disabled={(locked && !campaign.enabled) || busy}
          onChange={event => flip(event.currentTarget.checked)}
          className={busy ? 'cursor-wait' : undefined}
        />
      </Group>
    </Paper>
  )
}

/** Where the campaign stands: its plan, how many clients it finds, its benefit and Meta's review. */
export function CampaignChips({ campaign, found }: { campaign: Campaign; found?: number | null }) {
  // How many it finds comes with the campaign's list; an older API still sends it with the campaign.
  const clients = found ?? campaign.candidates
  if (!campaign.plan.included) {
    return (
      <Group gap={6}>
        <Badge variant="light" color="gray" size="sm" radius="sm" tt="none" leftSection={<Lock className="size-3" />}>
          {campaign.plan.byRole
            ? 'No habilitada para tu usuario'
            : campaign.plan.availableIn
              ? `Disponible en el plan ${campaign.plan.availableIn}`
              : 'No incluida en tu plan'}
        </Badge>
      </Group>
    )
  }
  const review = campaignReview(campaign.templates)
  return (
    <Group gap={6}>
      {clients == null ? (
        <Skeleton h={20} w={92} radius="sm" aria-label="Contando clientes…" />
      ) : (
        <Badge variant="light" color="gray" size="sm" radius="sm" tt="none" leftSection={<Users className="size-3" />}>
          <span className="font-mono tabular-nums">{clients.toLocaleString('es-AR')}</span>{' '}
          {clients === 1 ? 'cliente' : 'clientes'}
        </Badge>
      )}
      <Badge variant="light" color="violet" size="sm" radius="sm" tt="none">
        <span className="font-mono tabular-nums">{campaign.discountPercent}%</span> de beneficio
      </Badge>
      <Badge variant="light" color={REVIEW_COLORS[review]} size="sm" radius="sm" tt="none">
        {REVIEW_LABELS[review]}
      </Badge>
    </Group>
  )
}
