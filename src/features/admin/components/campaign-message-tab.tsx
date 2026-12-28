import { useState } from 'react'
import { RefreshCw, Save } from 'lucide-react'
import { toast } from 'sonner'
import { Badge, Button, Checkbox, Group, Paper, Stack, Switch, Text, Textarea, TextInput } from '@mantine/core'
import { ApiError } from '@/lib/api-client'
import type { Campaign, CampaignTemplate } from '@/types/api/campaigns'
import { pickedOptions, useCampaignEditor } from '../hooks/use-campaign-editor'
import { REVIEW_COLORS, REVIEW_LABELS } from '../lib/campaigns-format'
import { Modal } from './panel-modal'

const failed = (error: unknown, fallback: string) =>
  toast.error(error instanceof ApiError && error.status < 500 ? error.message : fallback)

/** The small uppercase title over each block of the right column. */
function SideTitle({ children }: { children: string }) {
  return (
    <Text size="xs" c="dimmed" tt="uppercase" fw={500} lts="0.06em">
      {children}
    </Text>
  )
}

/** The message as WhatsApp shows it, on the chat background (the inbox's WhatsApp palette). */
function MessagePreview({ text }: { text: string }) {
  return (
    <div className="wa wa-wallpaper rounded-md p-4">
      <div className="ml-auto max-w-[92%] rounded-lg rounded-tr-none bg-(--wa-bubble-out) px-3 py-2 text-[13.5px] leading-relaxed whitespace-pre-wrap text-(--wa-text) shadow-sm">
        {text}
      </div>
    </div>
  )
}

/** Where Meta's review stands in each WhatsApp account of the organization. */
function TemplateStatusList({ templates }: { templates: CampaignTemplate[] }) {
  if (!templates.length) {
    return (
      <Text size="xs" c="dimmed">
        La organización todavía no tiene un número de WhatsApp conectado para mandar el mensaje a Meta.
      </Text>
    )
  }
  return (
    <ul className="flex flex-col gap-2">
      {templates.map((template, i) => (
        <Paper component="li" key={`${template.wabaName ?? 'cuenta'}-${i}`} withBorder radius="md" px="sm" py={10}>
          <Group justify="space-between" gap="xs">
            <div className="min-w-0">
              <Text size="sm" fw={500} truncate>
                {template.wabaName ?? 'Cuenta de WhatsApp'}
              </Text>
              <Text size="xs" c="dimmed" className="font-mono tabular-nums">
                {template.numbers.join(', ') || 'Sin números'}
              </Text>
            </div>
            <Badge variant="light" color={REVIEW_COLORS[template.status]} size="sm" radius="sm" tt="none">
              {REVIEW_LABELS[template.status]}
            </Badge>
          </Group>
          {template.reason && (
            <Text size="xs" c="red" mt={6}>
              {template.reason}
            </Text>
          )}
        </Paper>
      ))}
    </ul>
  )
}

/** "Mensaje": the text the clients receive, the percentage, the campaign's settings and Meta's review. */
export function CampaignMessageTab({ campaign }: { campaign: Campaign }) {
  const {
    textareaRef,
    body,
    setBody,
    percent,
    setPercent,
    settings,
    setSetting,
    toggleOption,
    preview,
    error: draftError,
    dirty,
    bodyChanged,
    changes,
    insertPlaceholder,
    update,
    refreshTemplates,
  } = useCampaignEditor(campaign)
  const [confirmBody, setConfirmBody] = useState(false)

  const save = () => {
    setConfirmBody(false)
    update.mutate(
      { kind: campaign.kind, data: changes },
      {
        onSuccess: () =>
          toast.success(bodyChanged ? 'Mensaje guardado y enviado a revisión de Meta' : 'Campaña guardada'),
        onError: error => failed(error, 'No se pudo guardar la campaña'),
      },
    )
  }
  const requestSave = () => (bodyChanged ? setConfirmBody(true) : save())
  const askMeta = () =>
    refreshTemplates.mutate(campaign.kind, {
      onSuccess: () => toast.success('Estado actualizado con Meta'),
      onError: error => failed(error, 'No se pudo consultar a Meta'),
    })

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
      <Paper withBorder radius="md" p="md">
        <Stack gap="lg">
          <Stack gap={8}>
            <Textarea
              id={`campaign-body-${campaign.kind}`}
              label="Mensaje"
              ref={textareaRef}
              value={body}
              onChange={e => setBody(e.target.value)}
              rows={6}
              size="sm"
              classNames={{ input: 'text-[13.5px] leading-relaxed' }}
            />
            <Group gap={6}>
              <Text size="xs" c="dimmed">
                Insertar dato:
              </Text>
              {campaign.placeholders.map(placeholder => (
                <Button
                  key={placeholder.key}
                  type="button"
                  size="compact-xs"
                  variant="default"
                  radius="xl"
                  fw={500}
                  onClick={() => insertPlaceholder(placeholder.key)}
                  title={`Ejemplo: ${placeholder.example}`}
                >
                  {placeholder.label}
                </Button>
              ))}
            </Group>
            <Text size="xs" c="dimmed">
              Cada dato entre llaves se completa con el del cliente. El mensaje no puede empezar ni terminar con un
              dato. Si cambiás el texto, Meta lo vuelve a revisar; el porcentaje se puede cambiar cuando quieras.
            </Text>
          </Stack>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput
              id={`campaign-percent-${campaign.kind}`}
              label="Beneficio (%)"
              description="Va en el lugar de {porcentaje}."
              inputWrapperOrder={['label', 'input', 'description']}
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              step={1}
              value={percent}
              onChange={e => setPercent(e.target.value)}
              size="sm"
              classNames={{ input: 'font-mono tabular-nums' }}
            />
            {campaign.settingFields.map(field =>
              field.type === 'boolean' ? (
                <Switch
                  key={field.key}
                  data-help={`campana-${field.key}`}
                  className="sm:col-span-2"
                  size="sm"
                  label={field.label}
                  description={field.help}
                  checked={settings[field.key] === 'true'}
                  onChange={e => setSetting(field.key, String(e.currentTarget.checked))}
                />
              ) : field.type === 'options' ? (
                <fieldset key={field.key} className="flex flex-col gap-2 sm:col-span-2">
                  <legend className="mb-2 text-sm leading-none font-medium">{field.label}</legend>
                  <Group gap="lg" className="gap-y-2">
                    {(field.options ?? []).map(option => (
                      <Checkbox
                        key={option.value}
                        size="xs"
                        label={option.label}
                        checked={pickedOptions(field, settings[field.key] ?? '').includes(option.value)}
                        onChange={() => toggleOption(field, option.value)}
                      />
                    ))}
                  </Group>
                  <Text size="xs" c="dimmed">
                    {field.help}
                  </Text>
                </fieldset>
              ) : (
                <TextInput
                  key={field.key}
                  id={`campaign-${campaign.kind}-${field.key}`}
                  label={field.label}
                  description={field.help}
                  inputWrapperOrder={['label', 'input', 'description']}
                  type={field.type === 'number' ? 'number' : 'text'}
                  inputMode={field.type === 'number' ? 'numeric' : undefined}
                  min={field.min}
                  max={field.max}
                  value={settings[field.key] ?? ''}
                  onChange={e => setSetting(field.key, e.target.value)}
                  placeholder={field.type === 'codes' ? 'A, B, B1' : field.type === 'days' ? '15, 7' : undefined}
                  size="sm"
                  classNames={{ input: 'font-mono tabular-nums' }}
                />
              ),
            )}
          </div>

          <Group gap="sm">
            <Button
              type="button"
              size="sm"
              onClick={requestSave}
              disabled={!dirty || !!draftError}
              loading={update.isPending}
              leftSection={<Save className="size-4" />}
            >
              Guardar
            </Button>
            {draftError && dirty && (
              <Text size="xs" c="red">
                {draftError}
              </Text>
            )}
          </Group>
        </Stack>
      </Paper>

      <Stack gap="lg">
        <Stack gap={8}>
          <SideTitle>Así lo ve el cliente</SideTitle>
          <MessagePreview text={preview} />
        </Stack>
        <Stack gap={8}>
          <Group justify="space-between" gap="xs">
            <SideTitle>Revisión de Meta</SideTitle>
            <Button
              type="button"
              size="xs"
              variant="default"
              onClick={askMeta}
              disabled={campaign.templates.length === 0}
              loading={refreshTemplates.isPending}
              leftSection={<RefreshCw className="size-3.5" />}
            >
              Consultar a Meta
            </Button>
          </Group>
          <TemplateStatusList templates={campaign.templates} />
          <Text size="xs" c="dimmed">
            Es un solo texto para todos los números de la organización. Un número que se conecta después lo recibe solo
            en menos de una hora, y Meta lo revisa en su cuenta.
          </Text>
        </Stack>
      </Stack>

      <Modal
        opened={confirmBody}
        onClose={() => setConfirmBody(false)}
        centered
        withCloseButton={false}
        title={<Text fw={600}>Mandar el mensaje nuevo a Meta</Text>}
      >
        <Text size="sm" c="dimmed">
          El mensaje nuevo se manda a revisión de Meta (de minutos a un día). Hasta que lo aprueben no se puede enviar
          esta campaña.
        </Text>
        <Group justify="flex-end" gap="xs" mt="lg">
          <Button variant="default" onClick={() => setConfirmBody(false)}>
            Cancelar
          </Button>
          <Button onClick={save}>Guardar y mandar a Meta</Button>
        </Group>
      </Modal>
    </div>
  )
}
