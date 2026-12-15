import type { TabLike } from '../Tab/DiffTab'
import { UNTITLED } from './untitled'

// What the bar shows: a name a reader typed, over the one the comparison
// gives.
export function tabLabel(tab: TabLike): string {
  return (
    [tab?.customTitle, tab?.title].find((name) => name !== undefined && name !== '') ?? UNTITLED
  )
}
