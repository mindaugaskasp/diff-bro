import { type ComputedRef, type Ref, computed, ref, watch } from 'vue'
import { rankedMatches } from '../../../Shared/Ui/Search/rankedMatches'
import type { Fold } from '../Domain/foldHeader'
import type { QuickLookRow } from '../Domain/QuickLookRow'
import { selectableIndex } from '../Domain/selectableIndex'
import type { LauncherSources } from './LauncherSources'
import { listedRows } from './listedRows'

export interface LauncherRows {
  readonly results: ComputedRef<QuickLookRow[]>
  readonly current: ComputedRef<QuickLookRow | null>
  readonly isToolsOpen: Ref<boolean>
  readonly isLibraryOpen: Ref<boolean>
  readonly isLibraryUnreadable: Ref<boolean>
  toggleFold: (fold: Fold) => void
  land: (row: number) => void
  reset: () => void
}

interface Folds {
  readonly isToolsOpen: Ref<boolean>
  readonly isLibraryOpen: Ref<boolean>
}

function rowsOf(...[sources, query, folds]: [LauncherSources, Ref<string>, Folds]): {
  results: ComputedRef<QuickLookRow[]>
  toolRows: ComputedRef<QuickLookRow[]>
  isUnreadable: Ref<boolean>
  reread: () => void
} {
  const toolRows = computed(() => rankedMatches(query.value, sources.toolRows()))
  const recentTools = ref(sources.recentTools())
  const isUnreadable = ref(sources.isLibraryUnreadable())
  const results = computed(() =>
    listedRows({
      query: query.value,
      matchedTools: toolRows.value,
      snippets: sources.snippetRows(),
      isToolsOpen: folds.isToolsOpen.value,
      isLibraryOpen: folds.isLibraryOpen.value,
      recentTools: recentTools.value,
      isLibraryUnreadable: isUnreadable.value
    })
  )
  return {
    results,
    toolRows,
    isUnreadable,
    reread: (): void => {
      recentTools.value = sources.recentTools()
      isUnreadable.value = sources.isLibraryUnreadable()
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
  const folds = { isToolsOpen: ref(false), isLibraryOpen: ref(false) }
  const { results, toolRows, isUnreadable, reread } = rowsOf(sources, query, folds)
  const land = (row: number): void => {
    Object.assign(selected, { value: selectableIndex(results.value, row) })
  }
  const isOpen = (fold: Fold): Ref<boolean> =>
    fold === 'tools' ? folds.isToolsOpen : folds.isLibraryOpen
  followQuery({ query, toolRows, isToolsOpen: folds.isToolsOpen, results, selected, land })
  return {
    results,
    current: computed(() => results.value[selected.value] ?? null),
    ...folds,
    isLibraryUnreadable: isUnreadable,
    land,
    toggleFold: (fold): void => {
      isOpen(fold).value = !isOpen(fold).value
      if (isOpen(fold).value) return
      Object.assign(selected, { value: results.value.findIndex((row) => row.kind === fold) })
    },
    reset: (): void => {
      reread()
      folds.isToolsOpen.value = false
      folds.isLibraryOpen.value = false
      land(0)
    }
  }
}
