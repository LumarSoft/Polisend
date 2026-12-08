'use client'

import { useRef } from 'react'
import { ImageUp, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Group } from '@mantine/core'
import { ApiError } from '@/lib/api-client'
import type { PanelBrand } from '../lib/org-brand'
import { OrgMark } from './org-mark'

const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp']
const MAX_BYTES = 2 * 1024 * 1024

interface LogoMutation<TArg> {
  mutate: (arg: TArg, options: { onSuccess: () => void; onError: (error: unknown) => void }) => void
  isPending: boolean
}

interface LogoUploaderProps {
  brand: PanelBrand
  upload: LogoMutation<File>
  remove: LogoMutation<void>
  canEdit: boolean
}

function failed(error: unknown, fallback: string) {
  toast.error(error instanceof ApiError && error.status < 500 ? error.message : fallback)
}

/** The organization's mark with buttons to upload a logo (PNG, JPG or WebP) or go back to its initials. */
export function LogoUploader({ brand, upload, remove, canEdit }: LogoUploaderProps) {
  const input = useRef<HTMLInputElement>(null)
  const busy = upload.isPending || remove.isPending

  const pick = (file: File | undefined) => {
    if (!file) return
    if (!ACCEPTED.includes(file.type)) {
      toast.error('El logo tiene que ser PNG, JPG o WebP.')
      return
    }
    if (file.size > MAX_BYTES) {
      toast.error('El logo puede pesar hasta 2 MB.')
      return
    }
    upload.mutate(file, {
      onSuccess: () => toast.success('Logo actualizado'),
      onError: error => failed(error, 'No se pudo subir el logo'),
    })
  }

  return (
    <Group gap="md">
      <OrgMark brand={brand} size={64} className="rounded-md border border-line-2" />
      {canEdit && (
        <Group gap="xs">
          <input
            ref={input}
            type="file"
            accept={ACCEPTED.join(',')}
            className="hidden"
            onChange={event => {
              pick(event.target.files?.[0])
              event.target.value = ''
            }}
          />
          <Button
            type="button"
            variant="default"
            size="sm"
            disabled={busy && !upload.isPending}
            loading={upload.isPending}
            onClick={() => input.current?.click()}
            leftSection={<ImageUp className="size-4" />}
          >
            {brand.logoUrl ? 'Cambiar logo' : 'Subir logo'}
          </Button>
          {brand.logoUrl && (
            <Button
              type="button"
              variant="subtle"
              color="red"
              size="sm"
              disabled={busy}
              onClick={() =>
                remove.mutate(undefined, {
                  onSuccess: () => toast.success('Logo quitado: se muestran las iniciales'),
                  onError: error => failed(error, 'No se pudo quitar el logo'),
                })
              }
              leftSection={<Trash2 className="size-4" />}
            >
              Quitar
            </Button>
          )}
        </Group>
      )}
    </Group>
  )
}
