import { keyNameLength } from './keyNameLength'
import { MAX_KEY_NAME } from './maxKeyName'
import { normalizeKeyName } from './normalizeKeyName'

export function keyNameProblem(name: unknown): 'empty' | 'too-long' | null {
  const shown = normalizeKeyName(name)
  if (shown === '') return 'empty'
  return keyNameLength(shown) > MAX_KEY_NAME ? 'too-long' : null
}
