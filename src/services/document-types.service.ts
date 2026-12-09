import { apiRequest } from '@/lib/api-client'
import type { DocumentType } from '@/types/api/document-types'

export const documentTypesService = {
  list: (token: string) => apiRequest<DocumentType[]>('/admin/documentos/tipos', { token }),

  /** Returns the whole document catalog after the change. */
  update: (token: string, code: string, isActive: boolean) =>
    apiRequest<DocumentType[]>(`/admin/documentos/tipos/${encodeURIComponent(code)}`, {
      method: 'PATCH',
      token,
      body: { isActive },
    }),
}
