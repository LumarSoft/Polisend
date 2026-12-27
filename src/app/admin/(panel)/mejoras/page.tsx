'use client'

import { Lightbulb, Sparkles } from 'lucide-react'
import { Badge, Tabs } from '@mantine/core'
import { MejorasEditorView } from '@/features/admin/components/mejoras-editor-view'
import { MejorasView } from '@/features/admin/components/mejoras-view'
import { PlatformProposalsView } from '@/features/admin/components/platform-proposals-view'
import { ProposalsBoard } from '@/features/admin/components/proposals-board'
import { NetworkFilter } from '@/features/admin/components/network-filter'
import { PageContainer, PageHeader, PanelState } from '@/features/admin/components/panel-ui'
import { RequirePrincipal } from '@/features/admin/components/require-principal'
import { TabPanels } from '@/features/admin/components/tab-panels'
import { useNewProposalsCount } from '@/features/admin/hooks/use-proposals'
import { useRole } from '@/features/admin/hooks/use-role'
import { useUrlTab } from '@/features/admin/hooks/use-panel-link'
import { TabsList } from '@/features/admin/components/tabs-list'

export default function MejorasPage() {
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
