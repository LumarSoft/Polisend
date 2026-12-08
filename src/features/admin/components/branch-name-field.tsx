'use client'

import type { Ref } from 'react'
import { MapPin } from 'lucide-react'
import { TextInput } from '@mantine/core'
import { numberLabel } from '../lib/number-label'

interface Props {
  id: string
  value: string
  onChange: (value: string) => void
  /** The number, when it is already known, for the preview. */
  number?: string
  required?: boolean
  error?: string | null
  inputRef?: Ref<HTMLInputElement>
}

/** The branch's name, asked whenever a number is added: it is how the whole panel shows the number. */
export function BranchNameField({ id, value, onChange, number, required, error, inputRef }: Props) {
  const name = value.trim()
  return (
    <TextInput
      id={id}
      ref={inputRef}
      label="Nombre de la sucursal"
      required={required}
      withAsterisk={false}
      maxLength={60}
      placeholder="Ej: 27 de Febrero, Pueblo Esther"
      leftSection={<MapPin className="size-4" />}
      error={error || undefined}
      value={value}
      onChange={e => onChange(e.target.value)}
      inputWrapperOrder={['label', 'input', 'description', 'error']}
      description={
        <>
          Es el nombre con el que se va a ver este número en todo el panel: filtros, listados, Facturación y Status. Usá
          el que conocen en la oficina, como la calle o la localidad.
          {name && (
            <span className="mt-1 block">
              Se va a ver así:{' '}
              <span className="font-medium text-ink">
                {numberLabel({ number: number?.trim() || '+54 9 …', branchName: name })}
              </span>
            </span>
          )}
        </>
      }
    />
  )
}
