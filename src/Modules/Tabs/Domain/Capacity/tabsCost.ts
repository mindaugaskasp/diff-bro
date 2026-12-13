import type { TabLike } from '../Tab/DiffTab'
import { tabCost } from './tabCost'

export function tabsCost(tabs: readonly TabLike[] | null | undefined): number {
  return (tabs ?? []).reduce((cost, tab) => cost + tabCost(tab), 0)
}
