// The library's composables, bound to the app's own stores for the parts of
// the renderer that are still legacy.
import {
  type SnippetFill,
  type SnippetFilters,
  type SnippetRowActions,
  type SidebarTags,
  type TagField,
  useDiagramWarmup as warmWhenDiagrams,
  useSidebarTags as sidebarTagsOver,
  useSnippetDiffSync as followSnippets,
  useSnippetFill as fillOver,
  useSnippetFilters as filtersOver,
  useSnippetRowActions as rowActionsOver,
  useTagInput as tagFieldOver
} from '../../Modules/Snippets/renderer'
import { warmMermaid } from '../../renderer/src/composables/useMermaid.js'
import { comparisonDesk, fillDesk, rowDesk, sidebarDesk } from './snippetDesks'
import { useSnippetStore } from './useSnippetStore'

type Row = Parameters<typeof rowActionsOver>[0]

export const useSnippetFilters = (): SnippetFilters => filtersOver(useSnippetStore())

export const useTagInput = (
  initial: readonly string[] = [],
  shown: { visibleTags?: number } = {}
): TagField => tagFieldOver(useSnippetStore(), initial, shown.visibleTags)

export const useSidebarTags = (): SidebarTags => sidebarTagsOver(useSnippetStore(), sidebarDesk)

export const useSnippetFill = (): SnippetFill => fillOver(useSnippetStore(), fillDesk)

export const useSnippetRowActions = (row: Row): SnippetRowActions =>
  rowActionsOver(row, useSnippetStore(), rowDesk)

export const useSnippetDiffSync = (): void => {
  followSnippets(useSnippetStore(), comparisonDesk)
}

export const useDiagramWarmup = (): void => {
  warmWhenDiagrams(useSnippetStore(), () => void warmMermaid())
}
