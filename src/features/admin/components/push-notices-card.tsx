'use client'

import { useSyncExternalStore, type ReactNode } from 'react'
import { Bell, BellOff, Download } from 'lucide-react'
import { toast } from 'sonner'
import { Alert, Badge, Button, Group, Paper, Select, Switch, Text } from '@mantine/core'
import { deviceName, isAppleMobile } from '@/lib/device'
import { installPrompt } from '@/lib/install-prompt'
import type { PushChoices, PushDevice } from '@/types/api/push'
import { useOwnNumbers } from '../hooks/use-own-numbers'
import { useProfile } from '../hooks/use-profile'
import { useRole } from '../hooks/use-role'
import {
  PushGoneError,
  PushPermissionError,
  usePushAccount,
  usePushConfig,
  usePushDevice,
  usePushDeviceMutations,
} from '../hooks/use-push-device'
import { numberLabel } from '../lib/number-label'
import { numberOfDevice, pushSupport } from '../lib/push-device'

const ALL_NUMBERS = 'all'

const TOPICS = [
  {
    key: 'matters',
    label: 'Asuntos pendientes',
    description: 'Cuando entra uno nuevo: un siniestro, un pedido de asesor, una solicitud, una baja.',
  },
  {
    key: 'chats',
    label: 'Clientes que esperan a la oficina',
    description:
      'Cuando escriben en un chat que el bot no contesta y nadie lo abrió. Si lo tomó otra persona, le avisa solo a ella.',
  },
  { key: 'tasks', label: 'Tareas', description: 'Cuando alguien te asigna una o comenta una tuya.' },
] as const satisfies readonly { key: keyof PushChoices; label: string; description: string }[]

/** Where the system itself may be hiding them. Android calls it something else on every phone. */
const SYSTEM_SETTINGS: Record<string, string> = {
  Mac: 'Ajustes del Sistema › Notificaciones, en tu navegador (o en Polisend, si lo instalaste)',
  Windows: 'Configuración › Sistema › Notificaciones, en tu navegador (o en Polisend, si lo instalaste)',
  iPhone: 'Ajustes › Notificaciones › Polisend',
  iPad: 'Ajustes › Notificaciones › Polisend',
}

/** Mi cuenta › Avisos: the panel's notices on this phone or computer, with the panel closed. */
export function PushNoticesCard() {
  const { allowed } = usePushAccount()
  const { data: config } = usePushConfig(allowed)
  const { data: device, isPending, isError } = usePushDevice()
  // Off in the platform (no keys), or an API that does not have them yet.
  if (!allowed || !config?.publicKey) return null

  return (
    <Paper withBorder radius="md" p="md" maw={576} className="flex flex-col gap-4" data-help="cuenta-avisos">
      <div>
        <Group gap={10}>
          <Text component="h2" fz={14} fw={600}>
            Avisos en este dispositivo
          </Text>
          {!isPending &&
            (device ? (
              <Badge variant="light" color="green" size="sm" radius="sm" leftSection={<Bell className="size-3" />}>
                Activados
              </Badge>
            ) : (
              <Badge variant="light" color="gray" size="sm" radius="sm" leftSection={<BellOff className="size-3" />}>
                Desactivados
              </Badge>
            ))}
        </Group>
        <Text size="sm" c="dimmed" mt={4}>
          Te llegan a este teléfono o computadora aunque el panel esté cerrado. Se activan en cada dispositivo por
          separado y muestran quién y sobre qué, nunca lo que escribió el cliente.
          {['Mac', 'Windows'].includes(deviceName()) &&
            ' En la computadora no hace falta instalar nada: llegan mientras el navegador esté abierto.'}
        </Text>
      </div>
      {isError ? (
        <Note>No se pudo leer cómo están los avisos en este dispositivo. Recargá la página para probar de nuevo.</Note>
      ) : device ? (
        <DeviceChoices device={device} />
      ) : (
        !isPending && (
          <div data-help="avisos-activar">
            <TurnOn publicKey={config.publicKey} />
          </div>
        )
      )}
      <InstallButton />
    </Paper>
  )
}

function Note({ children }: { children: ReactNode }) {
  return (
    <Alert variant="light" color="gray" radius="md" p="sm">
      <Text size="sm">{children}</Text>
    </Alert>
  )
}

function TurnOn({ publicKey }: { publicKey: string }) {
  const { turnOn } = usePushDeviceMutations()
  const support = pushSupport()

  if (support === 'install-first') return <AppleInstallSteps />
  if (support === 'unsupported') {
    return (
      <Note>
        {isAppleMobile()
          ? 'Este iPhone necesita iOS 16.4 o más nuevo para mostrar avisos. Actualizalo desde Ajustes › General.'
          : 'Este navegador no puede mostrar avisos. Abrí el panel en Chrome, Edge, Firefox o Safari actualizados.'}
      </Note>
    )
  }
  if (support === 'blocked') {
    return (
      <Note>
        {isAppleMobile()
          ? 'Los avisos de Polisend están bloqueados en este iPhone. Permitilos en Ajustes › Notificaciones › Polisend y volvé a abrir la app.'
          : 'Los avisos de Polisend están bloqueados en este navegador. Tocá el ícono a la izquierda de la dirección, permití las notificaciones y recargá la página.'}
      </Note>
    )
  }

  const start = () =>
    turnOn.mutate(publicKey, {
      onSuccess: () => toast.success('Avisos activados en este dispositivo'),
      onError: error =>
        toast.error(
          error instanceof PushPermissionError
            ? 'Para activarlos hay que permitir las notificaciones cuando el navegador pregunta.'
            : 'No se pudieron activar los avisos. Intentá de nuevo.',
        ),
    })

  return (
    <div>
      <Button type="button" loading={turnOn.isPending} leftSection={<Bell className="size-4" />} onClick={start}>
        Activar avisos
      </Button>
    </div>
  )
}

/** Safari has no install button for a page to offer: the person does it by hand. */
function AppleInstallSteps() {
  return (
    <div className="flex flex-col gap-2 text-[13px] leading-relaxed text-muted-foreground">
      <p>En iPhone y iPad los avisos funcionan con el panel instalado como app:</p>
      <ol className="flex list-decimal flex-col gap-1 pl-5">
        <li>Abrí el panel en Safari.</li>
        <li>
          Tocá Compartir, el cuadrado con la flecha hacia arriba. Si no lo ves, está adentro del ícono de las rayitas, a
          la izquierda de la dirección, o del botón «···».
        </li>
        <li>
          Elegí «Agregar a Inicio». Si no aparece, tocá «Ver más» o bajá hasta el final de la lista y sumalo desde
          «Editar acciones».
        </li>
        <li>Si te muestra «Abrir como app web», dejalo activado. Tocá «Agregar».</li>
        <li>Abrí Polisend desde el ícono nuevo, ingresá y volvé acá, a Mi cuenta, para activar los avisos.</li>
      </ol>
    </div>
  )
}

function DeviceChoices({ device }: { device: PushDevice }) {
  const { change, turnOff, test } = usePushDeviceMutations()
  const { numbers } = useOwnNumbers()
  const { matters, chats, tasks, businessHoursOnly, phoneNumberId, numberChosen } = device
  const { data: profile } = useProfile()
  const { isSuperAdmin } = useRole()
  const officeLineId = isSuperAdmin ? (profile?.organization?.defaultPhoneNumber?.id ?? null) : null
  const shownNumberId = numberOfDevice(device, numbers, officeLineId)
  const systemSettings = SYSTEM_SETTINGS[deviceName()]

  const set = (part: Partial<PushChoices>) =>
    change.mutate(
      { matters, chats, tasks, businessHoursOnly, phoneNumberId, numberChosen, ...part },
      {
        onError: error =>
          toast.error(
            error instanceof PushGoneError
              ? 'El navegador dio de baja los avisos. Activalos de nuevo.'
              : 'No se pudo guardar. Intentá de nuevo.',
          ),
      },
    )

  const sendTest = () =>
    test.mutate(undefined, {
      onSuccess: () => toast.success('Aviso enviado', { description: 'Tiene que aparecer en unos segundos.' }),
      onError: error =>
        toast.error(
          error instanceof PushGoneError
            ? 'El navegador dio de baja los avisos. Activalos de nuevo.'
            : 'No se pudo mandar el aviso de prueba. Intentá de nuevo.',
        ),
    })

  return (
    <>
      <div className="flex flex-col gap-3">
        {TOPICS.map(({ key, label, description }) => (
          <Switch
            key={key}
            size="sm"
            label={label}
            description={description}
            disabled={change.isPending}
            checked={device[key]}
            onChange={e => set({ [key]: e.currentTarget.checked })}
          />
        ))}
      </div>
      {numbers.length > 1 && (
        <Select
          label="De qué número"
          description="Vale para los asuntos y los chats. Los chats que tomaste vos y tus tareas te avisan siempre."
          data-help="avisos-numero"
          allowDeselect={false}
          disabled={change.isPending}
          data={[
            { value: ALL_NUMBERS, label: 'Todos los que veo' },
            ...numbers.map(n => ({ value: String(n.id), label: numberLabel(n) })),
          ]}
          value={shownNumberId === null ? ALL_NUMBERS : String(shownNumberId)}
          onChange={value =>
            set({ phoneNumberId: value && value !== ALL_NUMBERS ? Number(value) : null, numberChosen: true })
          }
        />
      )}
      <Switch
        size="sm"
        label="Solo en el horario de atención"
        description="Fuera de hora no suena nada, y lo que entró no se avisa después: queda sin leer en el panel."
        disabled={change.isPending}
        checked={businessHoursOnly}
        onChange={e => set({ businessHoursOnly: e.currentTarget.checked })}
      />
      <Group gap="sm">
        <Button type="button" variant="light" loading={test.isPending} onClick={sendTest}>
          Mandar uno de prueba
        </Button>
        <Button
          type="button"
          variant="default"
          loading={turnOff.isPending}
          onClick={() => turnOff.mutate(undefined, { onSuccess: () => toast.success('Avisos desactivados acá') })}
        >
          Desactivar
        </Button>
      </Group>
      {systemSettings && (
        <Text size="xs" c="dimmed">
          ¿No aparece? Fijate que estén permitidos en {systemSettings}, y que no tengas activado un modo «No molestar».
        </Text>
      )}
    </>
  )
}

/** Only where the browser offers it (Chrome, Edge, Android) and the panel is not installed yet. */
function InstallButton() {
  const available = useSyncExternalStore(installPrompt.subscribe, installPrompt.available, () => false)
  if (!available) return null
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
      <Text size="sm" c="dimmed" className="min-w-0 flex-1">
        Instalá el panel para abrirlo desde su propio ícono, como una app.
        {deviceName() === 'Mac' && ' Los avisos también van a salir con ese ícono, en vez del de tu navegador.'}
      </Text>
      <Button
        type="button"
        variant="default"
        leftSection={<Download className="size-4" />}
        onClick={() => void installPrompt.ask()}
      >
        Instalar
      </Button>
    </div>
  )
}
