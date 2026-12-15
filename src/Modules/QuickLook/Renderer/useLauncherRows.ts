import { type ComputedRef, type Ref, computed, ref, watch } from 'vue'
import { rankedMatches } from '../../../Shared/Ui/Search/rankedMatches'
import type { QuickLookRow } from '../Domain/QuickLookRow'
import { selectableIndex } from '../Domain/selectableIndex'
import type { LauncherSources } from './LauncherSources'
import { listedRows } from './listedRows'

export interface LauncherRows {
  readonly results: ComputedRef<QuickLookRow[]>
  readonly current: ComputedRef<QuickLookRow | null>
  readonly isToolsOpen: Ref<boolean>
  toggleTools: () => void
  land: (row: number) => void
  reset: () => void
}

function rowsOf(...[sources, query, isToolsOpen]: [LauncherSources, Ref<string>, Ref<boolean>]): {
  results: ComputedRef<QuickLookRow[]>
  toolRows: ComputedRef<QuickLookRow[]>
  reread: () => void
} {
  const toolRows = computed(() => rankedMatches(query.value, sources.toolRows()))
  const recentTools = ref(sources.recentTools())
  const results = computed(() =>
    listedRows({
      query: query.value,
      matchedTools: toolRows.value,
      snippets: sources.snippetRows(),
      isToolsOpen: isToolsOpen.value,
      recentTools: recentTools.value
    })
  )
  return {
    results,
    toolRows,
    reread: (): void => {
      recentTools.value = sources.recentTools()
    }
  }
}

interface Following {
  readonly query: Ref<string>
  readonly toolRows: ComputedRef<QuickLookRow[]>
  readonly isToolsOpen: Ref<boolean>
  readonly results: ComputedRef<QuickLookRow[]>
  readonly selected: Ref<number>
  readonly land: (row: number) => void
}

function followQuery(following: Following): void {
  const { query, toolRows, isToolsOpen, results, selected, land } = following
  // A query that finds a tool lands on the first tool, past the header.
  watch(query, () => {
    isToolsOpen.value = query.value.trim() !== '' && toolRows.value.length > 0
    land(isToolsOpen.value ? 1 : 0)
  })
  // A shrinking list keeps the selection near where it was.
  watch(
    results,
    () => {
      land(selected.value)
    },
    { immediate: true }
  )
}

// The launcher's rows, and where the selection may rest among them.
export function useLauncherRows(
  ...[sources, query, selected]: [LauncherSources, Ref<string>, Ref<number>]
): LauncherRows {
  const isToolsOpen = ref(false)
  const { results, toolRows, reread } = rowsOf(sources, query, isToolsOpen)
  const land = (row: number): void => {
    Object.assign(selected, { value: selectableIndex(results.value, row) })
  }
  followQuery({ query, toolRows, isToolsOpen, results, selected, land })
  return {
    results,
    current: computed(() => results.value[selected.value] ?? null),
    isToolsOpen,
    land,
    toggleTools: (): void => {
      isToolsOpen.value = !isToolsOpen.value
      if (isToolsOpen.value) return
      Object.assign(selected, { value: results.value.findIndex((row) => row.kind === 'tools') })
    },
    reset: (): void => {
      reread()
      isToolsOpen.value = false
      land(0)
    }
  }
}
