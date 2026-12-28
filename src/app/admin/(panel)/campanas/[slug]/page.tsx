import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { CampaignView } from '@/features/admin/components/campaign-view'
import { CAMPAIGN_PAGES, campaignHref, campaignPageBySlug } from '@/features/admin/lib/campaign-pages'

interface CampanaPageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: CampanaPageProps): Promise<Metadata> {
  return { title: campaignPageBySlug((await params).slug)?.label }
}

export default async function CampanaPage({ params }: CampanaPageProps) {
  const { slug } = await params
  const page = campaignPageBySlug(slug)
  if (!page) redirect(campaignHref(CAMPAIGN_PAGES[0]))
  return <CampaignView key={page.kind} kind={page.kind} />
}
