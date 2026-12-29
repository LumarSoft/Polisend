'use client'

import { CircleUserRound } from 'lucide-react'
import { MyAccountSection } from './my-account-section'
import { PageContainer, PageHeader } from './panel-ui'

/** /admin/cuenta: the account of whoever is logged in (the Developer's only way to its account). */
export function MyAccountView() {
  return (
    <PageContainer width="narrow">
      <PageHeader
        title="Mi cuenta"
        icon={CircleUserRound}
        description="Tu nombre, tu correo, tu contraseña, los avisos en este dispositivo y la verificación en dos pasos."
      />
      <MyAccountSection />
    </PageContainer>
  )
}
