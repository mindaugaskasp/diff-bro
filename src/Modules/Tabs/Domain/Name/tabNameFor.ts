import { cleanTabName } from './cleanTabName'
import type { TabLike } from '../Tab/DiffTab'

// A saved comparison's name is the library's and is kept as it is; only a
// tab's own name is tidied.
export function tabNameFor(tab: TabLike, name: unknown): string {
  const hasEntry = typeof tab?.entryId === 'string' && tab.entryId !== ''
  return hasEntry ? (typeof name === 'string' ? name : '').trim() : cleanTabName(name)
}
