import { keyNameLength } from './keyNameLength'
import { MAX_KEY_NAME } from './maxKeyName'
import { normalizeKeyName } from './normalizeKeyName'

// A name read from a key file or text: refused, never cut, when too long.
export function importedKeyName(name: unknown): string {
  const shown = normalizeKeyName(name)
  if (keyNameLength(shown) > MAX_KEY_NAME) throw new Error('name-too-long')
  return shown
}
