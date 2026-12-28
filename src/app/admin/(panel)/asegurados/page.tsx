import { Suspense } from 'react'
import { AseguradosView } from '@/features/admin/components/asegurados-view'
import { screenMetadata } from '@/features/admin/lib/screen-titles'

export const metadata = screenMetadata('/admin/asegurados')

// AseguradosView opens a client's file from the URL (?cliente=ID, useSearchParams),
// which Next requires to be inside a Suspense boundary.
export default function AseguradosPage() {
  return (
    <Suspense>
      <AseguradosView />
    </Suspense>
  )
}
