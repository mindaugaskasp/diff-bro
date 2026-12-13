import { type ComputedRef, computed } from 'vue'
import { hasMatchingTag } from '../../../Modules/Snippets/renderer'
import type { DIFF_GROUPS } from './diffGroups'
import { useVaultStore } from './useVaultStore'

type Group = (typeof DIFF_GROUPS)[keyof typeof DIFF_GROUPS][number]
type Vault = ReturnType<typeof useVaultStore>
type Saved = ReturnType<Vault['ownActive']>[number]

interface DiffRow {
  readonly entry: Saved
  readonly group: Group
  // Its place in the whole group, so a drop means the same with a filter on.
  readonly index: number
}

interface RowFilter {
  readonly search: string
  readonly tags: readonly string[]
}

// The rows one list shows under the sidebar's search, tags and star
// filter, starred first.
export function useDiffRows(
  filter: () => RowFilter,
  [starred, rest]: readonly [Group, Group]
): { rows: ComputedRef<DiffRow[]>; items: ComputedRef<Saved[]>; filtering: ComputedRef<boolean> } {
  const vault = useVaultStore()
  const query = computed(() => filter().search.trim().toLowerCase())
  const isMatch = (entry: Saved): boolean =>
    (!query.value ||
      entry.name.toLowerCase().includes(query.value) ||
      entry.tags.some((tag) => tag.includes(query.value))) &&
    hasMatchingTag(entry.tags, filter().tags)
  const rowsOf = (group: Group): DiffRow[] => {
    const members = vault[group]()
    return members.filter(isMatch).map((entry) => ({ entry, group, index: members.indexOf(entry) }))
  }
  const rows = computed(() => [...rowsOf(starred), ...rowsOf(rest)])
  return {
    rows,
    items: computed(() => rows.value.map((row) => row.entry)),
    filtering: computed(() => query.value !== '' || filter().tags.length > 0)
  }
}
