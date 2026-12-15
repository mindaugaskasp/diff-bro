import type { DiffTab } from '../Tab/DiffTab'

// The tab a comparison handed over by git may take when none is free: the
// oldest that holds another of git's, and never the one being looked at.
export function recyclableTab(
  tabs: readonly DiffTab[] | null | undefined,
  activeId: string | null
): DiffTab | null {
  return (tabs ?? []).find((tab) => tab.transient === true && tab.id !== activeId) ?? null
}
