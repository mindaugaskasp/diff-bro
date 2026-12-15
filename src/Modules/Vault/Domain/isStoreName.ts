import type { StoreName } from './StoreName'
import { STORE_NAMES } from './storeNames'

const NAMES: readonly string[] = STORE_NAMES

export function isStoreName(name: unknown): name is StoreName {
  return typeof name === 'string' && NAMES.includes(name)
}
