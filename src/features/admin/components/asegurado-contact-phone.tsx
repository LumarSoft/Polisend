'use client'

import { useState, type FormEvent, type ReactNode } from 'react'
import { Loader2, Pencil, Smartphone, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { AdminClientDetail } from '@/types/api/clients'
import { useUpdateContactPhone } from '../hooks/use-update-contact-phone'
import { apiErrorMessage } from '../lib/api-error-message'

interface IconActionProps {
  label: string
  onClick: () => void
  disabled?: boolean
  children: ReactNode
}

function IconAction({ label, onClick, disabled, children }: IconActionProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          onClick={onClick}
          disabled={disabled}
          className="size-7 text-muted-foreground hover:bg-ember-soft hover:text-ember-2"
        >
          {children}
          <span className="sr-only">{label}</span>
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

/**
 * The second number of a client, the one the office loads when Triunfo's is old: the platform writes to it and the
 * bot recognizes the client from it. Triunfo's stays as Triunfo has it.
 */
export function ContactPhoneCell({ client }: { client: AdminClientDetail }) {
  const update = useUpdateContactPhone(client.id)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)
  const current = client.contactPhone ?? null

  const startEditing = () => {
    setDraft(current ?? '')
    setError(null)
    setEditing(true)
  }

  const save = (value: string | null) =>
    update.mutate(value, {
      onSuccess: () => {
        setEditing(false)
        setError(null)
        toast.success(value ? 'Teléfono de contacto guardado.' : 'Teléfono de contacto quitado.')
      },
      onError: err => {
        const message = apiErrorMessage(err)
        if (editing) setError(message)
        else toast.error(message)
      },
    })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    save(draft.trim() || null)
  }

  return (
    <div className="flex items-start gap-3" data-help="asegurado-telefono-contacto">
      <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-card text-muted-foreground ring-1 ring-line-2">
        <Smartphone className="size-4" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[10px] font-medium uppercase tracking-[0.14em] text-faint">Teléfono de contacto</div>
        {editing ? (
          <form onSubmit={submit} className="mt-1 space-y-1.5">
            <Input
              autoFocus
              value={draft}
              onChange={e => {
                setDraft(e.target.value)
                setError(null)
              }}
              placeholder="Ej.: 341 555-0175"
              inputMode="tel"
              maxLength={40}
              aria-label="Teléfono de contacto"
              aria-invalid={!!error}
              className="h-8 text-[13px]"
            />
            {error && <p className="text-[12px] leading-snug text-destructive">{error}</p>}
            <div className="flex gap-1.5">
              <Button type="submit" size="sm" className="h-7 px-2.5 text-[12px]" disabled={update.isPending}>
                {update.isPending && <Loader2 className="size-3.5 animate-spin" />}
                Guardar
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 px-2.5 text-[12px]"
                onClick={() => setEditing(false)}
                disabled={update.isPending}
              >
                Cancelar
              </Button>
            </div>
          </form>
        ) : (
          <div className="flex items-center gap-1">
            <span className={`truncate text-[13.5px] ${current ? 'text-ink-3' : 'text-muted-foreground'}`}>
              {current ?? 'Sin cargar'}
            </span>
            <IconAction
              label={current ? 'Editar teléfono de contacto' : 'Cargar teléfono de contacto'}
              onClick={startEditing}
            >
              <Pencil className="size-3.5" />
            </IconAction>
            {current && (
              <IconAction label="Quitar teléfono de contacto" onClick={() => save(null)} disabled={update.isPending}>
                {update.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <X className="size-3.5" />}
              </IconAction>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
