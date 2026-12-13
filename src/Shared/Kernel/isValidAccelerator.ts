import { ACCELERATOR_MODIFIERS } from './acceleratorModifiers'

// A binding fit to be registered with the system: a modifier at least,
// and exactly one key. A bare key would take that key from every app.
export function isValidAccelerator(stated: unknown): stated is string {
  if (typeof stated !== 'string') return false
  const parts = stated.split('+')
  const keys = parts.filter((part) => !ACCELERATOR_MODIFIERS.includes(part))
  return keys.length === 1 && keys[0] !== '' && parts.length > 1
}
