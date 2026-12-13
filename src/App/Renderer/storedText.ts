import { loadPersisted } from '../../renderer/src/persist.js'

// What is kept under a name, as text; null where nothing is.
export function storedText(name: string): string | null {
  const text: unknown = loadPersisted(name)
  return typeof text === 'string' ? text : null
}
