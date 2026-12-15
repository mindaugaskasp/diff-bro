import { type ComputedRef, computed } from 'vue'
import { toggledTags } from '../../Domain/Tag/toggledTags'
import type { SnippetStore } from '../Library/SnippetStore'

const DIM = 'var(--text-dim)'

// The sidebar's one tag filter, and the tags the saved diffs carry.
export interface SidebarDesk {
  readonly diffTags: () => readonly (readonly string[])[]
  readonly sidebarTags: () => readonly string[]
  readonly setSidebarTags: (tags: string[]) => void
}

interface SidebarTag {
  readonly name: string
  readonly color: string
  readonly count: number
}

export interface SidebarTags {
  readonly active: ComputedRef<readonly string[]>
  // Every tag of the diffs and the snippets, the most used first.
  readonly all: ComputedRef<SidebarTag[]>
  // The tags one panel's rows carry, for the search box's # scope.
  readonly namesIn: (panel: string) => string[]
  readonly pick: (name: string) => void
  readonly clear: () => void
}

// One tag filter across the whole sidebar, which the search box's # chip
// sets: the union of the diffs' tags and the snippets'.
export function useSidebarTags(store: SnippetStore, desk: SidebarDesk): SidebarTags {
  const snippetTags = (): readonly string[][] => store.entries.map((entry) => entry.tags)
  const all = computed(() => {
    const counts = new Map<string, number>()
    for (const tag of [...desk.diffTags(), ...snippetTags()].flat()) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1)
    }
    return [...counts]
      .map(([name, count]) => ({ name, color: store.colorOf(name) ?? DIM, count }))
      .toSorted((first, second) => second.count - first.count)
  })
  return {
    active: computed(() => desk.sidebarTags()),
    all,
    namesIn: (panel) => [
      ...new Set((panel === 'snippets' ? snippetTags() : desk.diffTags()).flat())
    ],
    pick: (name): void => {
      desk.setSidebarTags(toggledTags(desk.sidebarTags(), name))
    },
    clear: (): void => {
      desk.setSidebarTags([])
    }
  }
}
