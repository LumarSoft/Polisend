'use client'

import { ScreenError, type ScreenErrorProps } from '@/features/admin/components/screen-problem'

/** A screen broke: the menu and the top bar stay, to go to another one. */
export default function PanelScreenError(props: ScreenErrorProps) {
  return <ScreenError {...props} />
}
