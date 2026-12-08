'use client'

import Link from 'next/link'
import { Info } from 'lucide-react'
import { Alert, Tabs, Text } from '@mantine/core'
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
import { PageContainer, PageHeader, PanelState } from './panel-ui'

type DetailTab = 'clientes' | 'mensaje' | 'resultados'

/** One campaign's page: the portfolio suggests whom to offer something to, the office picks whom to write and follows each one. */
export function CampaignView({ kind }: { kind: CampaignKind }) {
  const { isDeveloper, isLoading: roleLoading } = useRole()
  // Nothing loads while an Owner's zone change left it without a principal (RequirePrincipal shows why).
  const { data, isLoading, isError } = useCampaigns(useTenantQueriesEnabled())
  const [tab, setTab] = useUrlTab<DetailTab>(['clientes', 'mensaje', 'resultados'], 'clientes')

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
        {campaign && (
          <>
            <div className="mt-3">
              <CampaignChips campaign={campaign} />
            </div>
            <AskAssistantButton
              className="mt-3"
              label="¿Por dónde empiezo?"
              question={`Mirá la campaña ${campaign.label} y decime a quién conviene escribirle primero y por qué.`}
            />
          </>
        )}
      </PageHeader>

      <RequirePrincipal showFilter={false}>
        {campaign?.howItWorks && <CampaignHowItWorks steps={campaign.howItWorks} />}

        {isError && <PanelState kind="error" title="No se pudo cargar la campaña." className="mb-4" />}
        {isLoading && <PanelState kind="loading" />}

        {campaign && (
          <>
            {blocked && (
              <Alert variant="light" color="yellow" radius="md" mb="md" icon={<Info className="size-4" />}>
                {blocked}
              </Alert>
            )}
            <Tabs value={tab} onChange={value => value && setTab(value as DetailTab)} keepMounted={false}>
              <Tabs.List>
                <Tabs.Tab value="clientes">Clientes</Tabs.Tab>
                <Tabs.Tab value="mensaje">Mensaje</Tabs.Tab>
                <Tabs.Tab value="resultados">Resultados</Tabs.Tab>
              </Tabs.List>
              <Tabs.Panel value="clientes" pt="md">
                <CampaignClientsTab campaign={campaign} />
              </Tabs.Panel>
              <Tabs.Panel value="mensaje" pt="md">
                <CampaignMessageTab key={campaign.updatedAt ?? ''} campaign={campaign} />
              </Tabs.Panel>
              <Tabs.Panel value="resultados" pt="md">
                <CampaignResultsTab campaign={campaign} />
              </Tabs.Panel>
            </Tabs>
          </>
        )}
      </RequirePrincipal>
    </PageContainer>
  )
}
