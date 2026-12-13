import { type ComputedRef, type Ref, computed, ref } from 'vue'
import type { SnippetEntry } from '../../Domain/Library/SnippetEntry'
import { DEFAULT_TAG } from './defaultTag'
import type { SnippetStore } from '../Library/SnippetStore'

interface TagChip {
  readonly name: string
  readonly label: string
  // Null for the untagged.
  readonly color: string | null
  readonly count: number
}

export interface SnippetFilters {
  readonly query: Ref<string>
  readonly activeTags: Ref<Set<string>>
  readonly isFiltering: ComputedRef<boolean>
  readonly toggleTag: (name: string) => void
  readonly clearFilters: () => void
  readonly visibleFavorites: ComputedRef<SnippetEntry[]>
  readonly visibleOthers: ComputedRef<SnippetEntry[]>
  readonly hasVisible: ComputedRef<boolean>
  // The untagged first, then the tags in use, most recent first.
  readonly tagChips: ComputedRef<TagChip[]>
}

function isTextMatch(entry: SnippetEntry, typed: string): boolean {
  const needle = typed.trim().toLowerCase()
  if (needle === '' || entry.name.toLowerCase().includes(needle)) return true
  const isUntaggedAsked = entry.tags.length === 0 && 'default'.includes(needle)
  return isUntaggedAsked || entry.tags.some((tag) => tag.includes(needle))
}

// Either, not both: picking a second tag widens the list. Requiring every
// picked tag hid a snippet carrying only the first, which is the opposite of
// what picking it asked for.
function isTagMatch(entry: SnippetEntry, active: ReadonlySet<string>): boolean {
  const isCarried = (tag: string): boolean =>
    tag === DEFAULT_TAG ? entry.tags.length === 0 : entry.tags.includes(tag)
  return active.size === 0 || [...active].some(isCarried)
}

type Picking = Pick<SnippetFilters, 'query' | 'activeTags' | 'toggleTag' | 'clearFilters'>

function usePicking(store: SnippetStore): Picking {
  const query = ref('')
  const activeTags = ref(new Set<string>())
  const toggleTag = (name: string): void => {
    const next = new Set(activeTags.value)
    if (!next.delete(name)) next.add(name)
    activeTags.value = next
    // Used, so recent.
    if (name !== DEFAULT_TAG && next.has(name)) store.touchTag(name)
  }
  const clearFilters = (): void => {
    activeTags.value = new Set()
    query.value = ''
  }
  return { query, activeTags, toggleTag, clearFilters }
}

// Text search and tag selection for the snippets sidebar. The two compose:
// neither resets the other.
export function useSnippetFilters(store: SnippetStore): SnippetFilters {
  const picking = usePicking(store)
  const { query, activeTags } = picking
  const isShown = (entry: SnippetEntry): boolean =>
    isTextMatch(entry, query.value) && isTagMatch(entry, activeTags.value)
  const visibleFavorites = computed(() => store.favorites().filter(isShown))
  const visibleOthers = computed(() => store.others().filter(isShown))
  const tagChips = computed(() => [
    { name: DEFAULT_TAG, label: 'Default', color: null, count: store.defaultCount() },
    ...store.tagList().map(({ name, color, count }) => ({ name, label: name, color, count }))
  ])
  return {
    ...picking,
    isFiltering: computed(() => activeTags.value.size > 0 || query.value.trim() !== ''),
    visibleFavorites,
    visibleOthers,
    hasVisible: computed(() => visibleFavorites.value.length + visibleOthers.value.length > 0),
    tagChips
  }
}
