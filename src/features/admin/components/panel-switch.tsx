import { Loader, Switch } from '@mantine/core'

/** An on/off switch of the panel (a plan's function, a campaign). `busy` while its change is being saved. */
export function PanelSwitch({
  on,
  label,
  disabled = false,
  busy = false,
  onChange,
}: {
  on: boolean
  label: string
  disabled?: boolean
  busy?: boolean
  onChange: (on: boolean) => void
}) {
  return (
    <Switch
      size="sm"
      checked={on}
      aria-label={label}
      disabled={disabled || busy}
      onChange={() => onChange(!on)}
      thumbIcon={busy ? <Loader size={8} color="gray" /> : undefined}
      className={busy ? '[&_*]:!cursor-wait' : undefined}
    />
  )
}
