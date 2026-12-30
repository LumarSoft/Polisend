import { redirect } from 'next/navigation'
import { screenHref } from '@/features/admin/lib/panel-screens'

/** Balance mensual is part of Métricas since 28/12/2026: a saved link lands on its months. */
export default function BalancePage() {
  redirect(screenHref('balance'))
}
