import { isSameKeyName } from './isSameKeyName'

interface Named {
  readonly fingerprint: string
  readonly label: string
}

// Another key already wearing a name, or null.
export function nameHolder<TKey extends Named>(
  trusted: readonly TKey[],
  name: unknown,
  fingerprint: unknown
): TKey | null {
  const isOther = (key: TKey): boolean => key.fingerprint !== fingerprint
  return trusted.find((key) => isOther(key) && isSameKeyName(key.label, name)) ?? null
}
