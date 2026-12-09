import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { documentTypesService } from '@/services/document-types.service'
import { QUERY_KEYS } from '@/lib/query-keys'
import { useAuth } from '../context/auth-context'

export function useDocumentTypes() {
  const { token } = useAuth()

  return useQuery({
    queryKey: QUERY_KEYS.admin.documentTypes,
    queryFn: () => documentTypesService.list(token as string),
    enabled: !!token,
  })
}

export function useUpdateDocumentType() {
  const { token } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ code, isActive }: { code: string; isActive: boolean }) =>
      documentTypesService.update(token as string, code, isActive),
    onSuccess: catalog => queryClient.setQueryData(QUERY_KEYS.admin.documentTypes, catalog),
  })
}
