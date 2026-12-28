import { Suspense } from 'react'
import { InboxView } from '@/features/admin/components/inbox-view'
import { screenMetadata } from '@/features/admin/lib/screen-titles'

export const metadata = screenMetadata('/admin/inbox')

// InboxView reads the open chat from the URL (useSearchParams), which Next
// requires to be inside a Suspense boundary.
export default function InboxPage() {
  return (
    <Suspense>
      <InboxView />
    </Suspense>
  )
}
