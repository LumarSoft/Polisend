'use client'

import { useCallback, useState } from 'react'
import Link from 'next/link'
import { Info } from 'lucide-react'
import { Alert, Group, Paper, Skeleton, Tabs, Text } from '@mantine/core'
import type { CampaignKind } from '@/types/api/campaigns'
import { useCampaigns } from '../hooks/use-campaigns'
import { useRole } from '../hooks/use-role'
import { useTenantQueriesEnabled } from '../hooks/use-tenant-queries'
import { campaignPageByKind } from '../lib/campaign-pages'
import { sendBlockedReason } from '../lib/campaigns-format'
import { CampaignChips, CampaignHowItWorks, CampaignSwitch } from './campaign-controls'
import { AskAssistantButton } from './assistant-launcher'
import { CampaignClientsTab } from './campaign-clients-tab'
import { CampaignMessageTab } from './campaign-message-tab'
import { useUrlTab } from '../hooks/use-panel-link'
import { CampaignResultsTab } from './campaign-results-tab'
import { NetworkFilter } from './network-filter'
import { RequirePrincipal } from './require-principal'
import { Crossfade, listState } from './crossfade'
import { TabPanels } from './tab-panels'
import { PageContainer, PageHeader, PanelSkeleton, PanelState } from './panel-ui'
import { TabsList } from './tabs-list'

type DetailTab = 'clientes' | 'mensaje' | 'resultados'

/**
 * The page while the campaign loads, in the shape it will have. The title is known from the URL and shows at once;
 * the rest takes a moment the first time, because the API counts whom the campaign reaches across the whole
 * portfolio.
 */
function CampaignHeaderSkeleton() {
  return (
    <div aria-hidden>
      <Skeleton h={12} w="70%" maw={560} radius="sm" />
      <Group gap={6} mt={14}>
        <Skeleton h={20} w={92} radius="sm" />
        <Skeleton h={20} w={116} radius="sm" />
        <Skeleton h={20} w={132} radius="sm" />
      </Group>
      <Skeleton h={30} w={172} radius="md" mt={14} />
    </div>
  )
}

function CampaignBodySkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Cargando la campaña…">
      {/* Cómo funciona */}
      <Paper withBorder radius="md" p="md" mb="md" aria-hidden>
        <Skeleton h={14} w={120} radius="sm" />
        <Skeleton h={11} w="82%" radius="sm" mt={14} />
        <Skeleton h={11} w="68%" radius="sm" mt={9} />
        <Skeleton h={11} w="76%" radius="sm" mt={9} />
      </Paper>
      {/* Clientes · Mensaje · Resultados */}
      <div className="flex gap-6 border-b border-line pb-2.5" aria-hidden>
        <Skeleton h={14} w={62} radius="sm" />
        <Skeleton h={14} w={66} radius="sm" />
        <Skeleton h={14} w={84} radius="sm" />
      </div>
      {/* The list's search and filters, then its rows */}
      <Group gap="sm" mt="md" mb="sm" aria-hidden>
        <Skeleton h={36} w={260} radius="md" />
        <Skeleton h={36} w={150} radius="md" />
        <Skeleton h={36} w={150} radius="md" className="hidden md:block" />
      </Group>
      <Paper withBorder radius="md" px="md" aria-hidden>
        <PanelSkeleton shape="rows" rows={7} />
      </Paper>
    </div>
  )
}

/** One campaign's page: the portfolio suggests whom to offer something to, the office picks whom to write and follows each one. */
export function CampaignView({ kind }: { kind: CampaignKind }) {
  const { isDeveloper, isLoading: roleLoading } = useRole()
  // Nothing loads while an Owner's zone change left it without a principal (RequirePrincipal shows why).
  const { data, isLoading, isError } = useCampaigns(useTenantQueriesEnabled())
  const [tab, setTab] = useUrlTab<DetailTab>(['clientes', 'mensaje', 'resultados'], 'clientes')
  // How many clients the campaign finds, as its list last said. Kept with the campaign it belongs to: the same
  // component serves every campaign's page.
  const [found, setFound] = useState<{ kind: CampaignKind; count: number } | null>(null)
  const reportFound = useCallback((count: number) => setFound({ kind, count }), [kind])

  const campaign = data?.campaigns.find(c => c.kind === kind) ?? null
  const blocked = campaign ? sendBlockedReason(campaign) : null
  const page = campaignPageByKind(kind)

  if (!roleLoading && isDeveloper) {
    return (
      <PageContainer>
        <Text size="sm" c="dimmed">
          Cada organización arma sus campañas. Qué planes las incluyen se elige en{' '}
          <Link href="/admin/funciones" className="font-medium text-ember-2 underline-offset-2 hover:underline">
            Funciones por plan
          </Link>
          .
        </Text>
      </PageContainer>
    )
  }

  return (
    <PageContainer>
      <PageHeader
        title={campaign?.label ?? page?.label}
        icon={page?.icon}
        description={campaign?.description}
        actions={
          <>
            {/* An Owner's Zona › Principal › Productor; each tab keeps its own number filter. */}
            <NetworkFilter />
            {campaign && <CampaignSwitch campaign={campaign} />}
          </>
        }
      >
        <Crossfade swapKey={isLoading ? 'loading' : 'ready'} className="mt-3">
          {isLoading && <CampaignHeaderSkeleton />}
          {campaign && (
            <>
              <CampaignChips campaign={campaign} found={found?.kind === kind ? found.count : null} />
              <AskAssistantButton
                className="mt-3"
                label="¿Por dónde empiezo?"
                question={`Mirá la campaña ${campaign.label} y decime a quién conviene escribirle primero y por qué.`}
              />
            </>
          )}
        </Crossfade>
      </PageHeader>

      <RequirePrincipal showFilter={false}>
        <Crossfade swapKey={listState({ isLoading, isError })}>
          {campaign?.howItWorks && <CampaignHowItWorks steps={campaign.howItWorks} />}

          {isError && <PanelState kind="error" title="No se pudo cargar la campaña." className="mb-4" />}
          {isLoading && <CampaignBodySkeleton />}

          {campaign && (
            <>
              {blocked && (
                <Alert variant="light" color="yellow" radius="md" mb="md" icon={<Info className="size-4" />}>
                  {blocked}
                </Alert>
              )}
              <Tabs value={tab} onChange={value => value && setTab(value as DetailTab)}>
                <TabsList>
                  <Tabs.Tab value="clientes">Clientes</Tabs.Tab>
                  <Tabs.Tab value="mensaje">Mensaje</Tabs.Tab>
                  <Tabs.Tab value="resultados">Resultados</Tabs.Tab>
                </TabsList>
                <TabPanels
                  pt="md"
                  panels={{
                    clientes: <CampaignClientsTab campaign={campaign} onFound={reportFound} />,
                    mensaje: <CampaignMessageTab key={campaign.updatedAt ?? ''} campaign={campaign} />,
                    resultados: <CampaignResultsTab campaign={campaign} />,
                  }}
                />
              </Tabs>
            </>
          )}
        </Crossfade>
      </RequirePrincipal>
    </PageContainer>
  )
}
