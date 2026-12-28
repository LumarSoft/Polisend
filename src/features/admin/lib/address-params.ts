/** One value a screen keeps in the address: its name there (in Spanish, like the paths) and how it is read and written. */
export interface AddressParam<T> {
  name: string
  /** What the screen shows without it. It is never written: a clean address is the screen as it starts. */
  fallback: T
  /** Null for what is not one of its values: somebody may have edited the link. */
  read: (raw: string) => T | null
  write: (value: T) => string | null
}

export function positiveInt(raw: string | null): number | null {
  if (raw === null || !/^\d{1,9}$/.test(raw)) return null
  return Number(raw) || null
}

/** One of a list of values. */
export function choice<T extends string>(name: string, values: readonly T[], fallback: T): AddressParam<T> {
  return { name, fallback, read: raw => values.find(value => value === raw) ?? null, write: value => value }
}

/** One of a list of values, or none. */
export function optionalChoice<T extends string>(name: string, values: readonly T[]): AddressParam<T | undefined> {
  return {
    name,
    fallback: undefined,
    read: raw => values.find(value => value === raw) ?? null,
    write: value => value ?? null,
  }
}

/** One of a list of numbers (months, days). */
export function numberChoice<T extends number>(name: string, values: readonly T[], fallback: T): AddressParam<T> {
  return {
    name,
    fallback,
    read: raw => values.find(value => String(value) === raw) ?? null,
    write: value => String(value),
  }
}

/** A short text the panel itself offers (a payment method), or none. Never what somebody types: see panel-history.ts. */
export function labelParam(name: string): AddressParam<string> {
  return { name, fallback: '', read: raw => raw.slice(0, 60), write: value => value }
}

/** The id of something, or none. */
export function idParam(name: string): AddressParam<number | null> {
  return { name, fallback: null, read: positiveInt, write: value => (value === null ? null : String(value)) }
}

/** On or off; it starts off. */
export function flag(name: string): AddressParam<boolean> {
  return { name, fallback: false, read: raw => (raw === '1' ? true : null), write: value => (value ? '1' : null) }
}

/** A month (`2026-12`), or none for the one the screen starts on. */
export function monthParam(name: string): AddressParam<string | null> {
  return {
    name,
    fallback: null,
    read: raw => (/^\d{4}-(0[1-9]|1[0-2])$/.test(raw) ? raw : null),
    write: value => value,
  }
}

/** The page of a list. */
export const PAGE_PARAM: AddressParam<number> = { name: 'pagina', fallback: 1, read: positiveInt, write: String }
