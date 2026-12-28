'use client'

import { ScreenError, type ScreenErrorProps } from '@/features/admin/components/screen-problem'

/** What holds the screens broke (the menu, the top bar), or one of the screens before signing in. */
export default function AdminError(props: ScreenErrorProps) {
  return (
    <main className="flex min-h-svh items-center justify-center bg-background">
      <ScreenError {...props} />
    </main>
  )
}
