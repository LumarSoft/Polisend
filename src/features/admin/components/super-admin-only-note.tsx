import { Text } from '@mantine/core'

/** Under a setting of the whole organization that the user can read but not change. */
export function SuperAdminOnlyNote() {
  return (
    <Text size="xs" c="dimmed">
      Es de toda la organización: solo un SuperAdmin puede cambiarlo.
    </Text>
  )
}
