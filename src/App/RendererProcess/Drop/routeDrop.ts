import { type LoadedSide, shouldOpenDropAsSnippet } from '../../../Modules/Comparison/renderer'
import {
  DIFF_DRAG_TYPE,
  TAB_DRAG_TYPE,
  dragIdsFrom,
  isSampleDrag
} from '../../../Modules/Snippets/renderer'
import { isSnippetTab, tabContents } from '../../../Modules/Tabs/renderer'
import { useCommands } from '../Command/useCommands'
import { hasOpenedSavedDiff } from '../Vault/hasOpenedSavedDiff'
import { t } from '../../../Shared/Ui/Locale/t'
import { dropSide } from './dropSide'
import { isInDiffRegion } from './isInDiffRegion'
import type { useDiffStore } from '../Comparison/useDiffStore'
import { useOnboardingStore } from '../Onboarding/useOnboardingStore'
import { useShareStore } from '../Sharing/useShareStore'
import { useTabsStore } from '../Tabs/useTabsStore'
import type { DropTransfer, WindowDrop } from './WindowDrop'

type Comparison = ReturnType<typeof useDiffStore>

const isLoadedSide = (source: object): source is LoadedSide =>
  typeof Reflect.get(source, 'name') === 'string'

const typesOf = (transfer: DropTransfer | null | undefined): string[] =>
  Array.from(transfer?.types ?? [])

// Read through the transfer itself: the browser's getData needs its object.
const idsOf = (transfer: DropTransfer | null | undefined, flavour?: string): string[] => {
  const read = transfer?.getData
  if (!transfer || !read) return []
  return dragIdsFrom(
    { types: transfer.types ?? [], ['getData']: (asked) => Reflect.apply(read, transfer, [asked]) },
    flavour
  )
}

const endingIn = (paths: readonly string[], ending: string): string | undefined =>
  paths.find((path) => path.toLowerCase().endsWith(ending))

// A dropped key or sealed diff is not a comparison: each opens its own flow.
async function dropPaths(
  ...[comparison, paths, side]: [Comparison, string[], 'left' | 'right' | null]
): Promise<unknown> {
  const keyPath = endingIn(paths, '.diffbrokey')
  if (keyPath) return useShareStore().receiveDroppedKey(keyPath)
  const sharedPath = endingIn(paths, '.diffbro')
  if (sharedPath) return useShareStore().receiveDroppedDiff(sharedPath)
  const isAsSnippet = shouldOpenDropAsSnippet({
    count: paths.length,
    targetSide: side,
    hasLeft: Boolean(comparison.left),
    hasRight: Boolean(comparison.right),
    isOnSnippet: isSnippetTab(useTabsStore().activeTab)
  })
  if (isAsSnippet) return useCommands().runCli({ name: 'open-with', files: paths })
  return comparison.dropFiles(paths, side)
}

// What an open snippet tab shows now, as a side; none for a secret one.
const tabSide = (tabId: string): LoadedSide | null => {
  const source = tabContents.snippetSource(tabId)
  return source && isLoadedSide(source) ? source : null
}

// An open snippet tab, dropped on the comparison: its text fills a side.
async function hasDroppedTab(dropped: WindowDrop, comparison: Comparison): Promise<boolean> {
  const transfer = dropped.dataTransfer
  if (!typesOf(transfer).includes(TAB_DRAG_TYPE) || !transfer?.getData) return false
  const source = isInDiffRegion(dropped) ? tabSide(transfer.getData(TAB_DRAG_TYPE)) : null
  if (source) await comparison.dropFiles([source], dropSide(dropped))
  return true
}

async function dropDiff(dropped: WindowDrop, comparison: Comparison, id: string): Promise<void> {
  if (!isInDiffRegion(dropped)) return
  // The same act by another gesture, so it cannot fail in silence.
  if (!(await hasOpenedSavedDiff(id)))
    comparison.showNotice(t('savedDiffRow.expiredOrUndecryptable'))
}

async function hasDroppedRow(dropped: WindowDrop, comparison: Comparison): Promise<boolean> {
  const [diffId] = idsOf(dropped.dataTransfer, DIFF_DRAG_TYPE)
  if (diffId !== undefined) await dropDiff(dropped, comparison, diffId)
  else if (!(await hasDroppedTab(dropped, comparison))) {
    const ids = idsOf(dropped.dataTransfer)
    if (ids.length === 0) return false
    if (isInDiffRegion(dropped)) await comparison.dropSnippets(ids, dropSide(dropped))
  }
  return true
}

// What a release means, by its payload: a diff replaces the comparison, a
// snippet fills one side, a file may do either.
export async function routeDrop(dropped: WindowDrop, comparison: Comparison): Promise<void> {
  if (isSampleDrag(dropped.dataTransfer)) {
    await useOnboardingStore().loadSample()
    return
  }
  if (await hasDroppedRow(dropped, comparison)) return
  const paths = Array.from(dropped.dataTransfer?.files ?? [])
    .map((file) => window.api.getPathForFile(file))
    .filter(Boolean)
  if (paths.length > 0) await dropPaths(comparison, paths, dropSide(dropped))
}
