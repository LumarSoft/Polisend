'use client'

import { Lightbulb, Sparkles } from 'lucide-react'
import { Badge, Tabs } from '@mantine/core'
import { MejorasEditorView } from './mejoras-editor-view'
import { MejorasView } from './mejoras-view'
import { PlatformProposalsView } from './platform-proposals-view'
import { ProposalsBoard } from './proposals-board'
import { NetworkFilter } from './network-filter'
import { PageContainer, PageHeader, PanelState } from './panel-ui'
import { RequirePrincipal } from './require-principal'
import { TabPanels } from './tab-panels'
import { useNewProposalsCount } from '../hooks/use-proposals'
import { useRole } from '../hooks/use-role'
import { useUrlTab } from '../hooks/use-address'
import { TabsList } from './tabs-list'

/** Mejoras: what changed in the panel, and the proposals to improve it, each in its tab. */
export function MejorasScreen() {
  const { isDeveloper, isLoading } = useRole()
  const { data: newProposals } = useNewProposalsCount(isDeveloper)
  const [tab, setTab] = useUrlTab(['mejoras', 'propuestas'] as const, 'mejoras')

  if (isLoading) {
    return (
      <PageContainer width="narrow">
        <PanelState kind="loading" bare />
      </PageContainer>
    )
  }

  return (
    <PageContainer width="narrow">
      <PageHeader
        title="Mejoras"
        icon={Sparkles}
        description="Lo nuevo del panel y las propuestas para mejorarlo."
        // An Owner's Zona › Principal: the proposals are each principal's.
        actions={<NetworkFilter showProducer={false} />}
      />
      <RequirePrincipal showFilter={false}>
        <Tabs value={tab} onChange={value => value && setTab(value as typeof tab)} keepMounted={false}>
          <TabsList>
            <Tabs.Tab value="mejoras" leftSection={<Sparkles className="size-4" />}>
              Mejoras
            </Tabs.Tab>
            <Tabs.Tab
              data-help="mejoras-propuestas"
              value="propuestas"
              leftSection={<Lightbulb className="size-4" />}
              rightSection={
                isDeveloper && !!newProposals?.count ? (
                  <Badge size="xs" variant="filled" circle={newProposals.count < 10}>
                    {newProposals.count}
                  </Badge>
                ) : undefined
              }
            >
              Propuestas
            </Tabs.Tab>
          </TabsList>
          {/* Lumar writes and answers; everyone else reads and proposes. */}
          <TabPanels
            pt="lg"
            panels={{
              mejoras: isDeveloper ? <MejorasEditorView /> : <MejorasView />,
              propuestas: isDeveloper ? <PlatformProposalsView /> : <ProposalsBoard />,
            }}
          />
        </Tabs>
      </RequirePrincipal>
    </PageContainer>
  )
}
