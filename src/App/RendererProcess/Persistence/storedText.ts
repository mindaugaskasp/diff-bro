import { bridgeFunction } from '../WindowApi/bridgeFunction'
import { localKey } from './localKey'

// What is kept under a name, as text; null where nothing is. The file store
// answers synchronously, so a store can read it while it is set up.
export function storedText(name: string): string | null {
  const load = bridgeFunction('storeLoad')
  const text: unknown = load ? load(name) : localStorage.getItem(localKey(name))
  return typeof text === 'string' ? text : null
}
