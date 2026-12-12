import { computed } from 'vue'
import { hasMatchingTag } from '../../../Modules/Snippets/renderer'
import { useVaultStore } from '../../../App/Renderer/useVaultStore'

export const OWN_GROUPS = ['favoritesOwn', 'ownActive']
export const RECEIVED_GROUPS = ['importedFavorites', 'importedOthers']

/**
 * The rows one list shows under the sidebar's search, tags and ★ filter, starred first.
 * @param {() => {search: string, tags: string[]}} filter
 * @param {string[]} groups the starred vault group, then the rest
 */
export function useDiffRows(filter, [starred, rest]) {
  const vault = useVaultStore()
  const q = computed(() => filter().search.trim().toLowerCase())
  const filtering = computed(() => !!q.value || filter().tags.length > 0)
  const isMatch = (e) =>
    (!q.value ||
      e.name.toLowerCase().includes(q.value) ||
      e.tags.some((t) => t.includes(q.value))) &&
    hasMatchingTag(e.tags, filter().tags)
  // A row keeps its index in the FULL group, so a drop means the same with a filter on.
  const placed = (group) => {
    const members = vault[group]()
    return members.filter(isMatch).map((entry) => ({ entry, group, index: members.indexOf(entry) }))
  }
  const rows = computed(() => [...placed(starred), ...placed(rest)])
  const items = computed(() => rows.value.map((r) => r.entry))
  return { rows, items, filtering }
}
