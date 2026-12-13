import { isSnippetTab, tabContents } from '../../../Modules/Tabs/renderer'
import { computed, ref } from 'vue'
import {
  DIFF_DRAG_TYPE,
  TAB_DRAG_TYPE,
  dragIdsFrom,
  isSampleDrag
} from '../../../Modules/Snippets/renderer'
import { openSavedDiff } from './useSavedDiffOpen'
import { isSnippetDragType } from '../../../Modules/Snippets/renderer'
import { useShareStore } from '../../../App/Renderer/useShareStore'
import { useOnboardingStore } from '../../../App/Renderer/useOnboardingStore'
import { t } from '../i18n'
import { useCommands } from './useCommands'
import { useTabsStore } from '../../../App/Renderer/useTabsStore'

import { shouldOpenDropAsSnippet } from '../../../Modules/Comparison/renderer'

// Load a dropped file's text into a tool input. getPathForFile registers the
// path with main's read allowlist (src/main/files.js).
export function useFileTextDrop(apply) {
  async function onDropFile(e) {
    const file = e.dataTransfer?.files?.[0]
    if (!file) return
    const path = window.api.getPathForFile(file)
    if (!path) return
    const res = await window.api.readFile(path)
    if (res && !res.error && res.content != null) apply(res.content, res.name, res.path)
  }
  return { onDropFile }
}

const hasFiles = (e) => Array.from(e.dataTransfer?.types ?? []).includes('Files')
const snippetIds = (e) => dragIdsFrom(e.dataTransfer)
const diffIds = (e) => dragIdsFrom(e.dataTransfer, DIFF_DRAG_TYPE)
// Types only: the payload is unreadable until drop.
// Which flavour is in flight. The overlay says what will HAPPEN, and a diff
// replaces the whole comparison while a snippet fills one side — so one flag
// for "not a file" was never enough.
const dragKindOf = (e) => {
  const types = Array.from(e.dataTransfer?.types ?? [])
  if (types.includes(DIFF_DRAG_TYPE)) return 'diff'
  if (isSnippetDragType(e.dataTransfer) || types.includes(TAB_DRAG_TYPE)) return 'snippet'
  return 'files'
}
const isRowDrag = (e) => dragKindOf(e) !== 'files'
const hasDroppablePayload = (e) => hasFiles(e) || isRowDrag(e) || isSampleDrag(e.dataTransfer)
// A drop on a pane label, or on either half of an open comparison, targets that side.
const halfUnder = (e) => {
  const halves = e.target.closest?.('[data-drop-halves]')
  if (!halves) return null
  const { left, width } = halves.getBoundingClientRect()
  return e.clientX < left + width / 2 ? 'left' : 'right'
}
const sideUnder = (e) => e.target.closest?.('[data-side]')?.dataset.side ?? halfUnder(e)
// A snippet BECOMES the comparison, so it has to be released on the thing it
// will be compared in. Bound to the window, this handler accepted one dropped
// anywhere — over the sidebar, over the toolbar, or from a drag that never
// really left the row — and silently replaced what was on screen. Files keep
// the window-wide target: dropping a file on the app is its own gesture.
const isInDiffRegion = (e) => !!e.target?.closest?.('[data-drop-region="diff"]')

// A dropped key or sealed diff is not a comparison: each opens its own flow.
async function dropPaths(store, paths, targetSide) {
  const keyPath = paths.find((p) => p.toLowerCase().endsWith('.diffbrokey'))
  if (keyPath) return useShareStore().receiveDroppedKey(keyPath)
  const sharedPath = paths.find((p) => p.toLowerCase().endsWith('.diffbro'))
  if (sharedPath) return useShareStore().receiveDroppedDiff(sharedPath)
  const asSnippet = shouldOpenDropAsSnippet({
    count: paths.length,
    targetSide,
    hasLeft: !!store.left,
    hasRight: !!store.right,
    isOnSnippet: isSnippetTab(useTabsStore().activeTab)
  })
  if (asSnippet) return useCommands().runCli({ name: 'open-with', files: paths })
  return store.dropFiles(paths, targetSide)
}

// An open snippet tab, dropped on the comparison: its current text fills a side.
async function dropTab(e, store) {
  if (!Array.from(e.dataTransfer?.types ?? []).includes(TAB_DRAG_TYPE)) return false
  const tabId = e.dataTransfer.getData(TAB_DRAG_TYPE)
  const source = isInDiffRegion(e) && tabContents.snippetSource(tabId)
  if (source) await store.dropFiles([source], sideUnder(e))
  return true
}

// What a release actually means, by payload. A dropped DIFF replaces the
// comparison wholesale; a dropped snippet fills one side; a file may be either.
// Both row flavours only count inside the column that will host them.
async function routeDrop(e, store) {
  if (isSampleDrag(e.dataTransfer)) return useOnboardingStore().loadSample()
  const dropped = diffIds(e)
  if (dropped.length) {
    if (!isInDiffRegion(e)) return
    // The same action by another gesture, so it cannot fail in silence.
    if (!(await openSavedDiff(dropped[0])))
      store.showNotice(t('savedDiffRow.expiredOrUndecryptable'))
    return
  }
  if (await dropTab(e, store)) return
  const ids = snippetIds(e)
  if (ids.length) {
    if (isInDiffRegion(e)) await store.dropSnippets(ids, sideUnder(e))
    return
  }
  if (!hasFiles(e)) return
  const paths = Array.from(e.dataTransfer.files)
    .map((f) => window.api.getPathForFile(f))
    .filter(Boolean)
  if (paths.length) await dropPaths(store, paths, sideUnder(e))
}

const preventing = (fn) => (e) => {
  e.preventDefault()
  return fn(e)
}

// One object the window binds with `v-on`: five separate attributes are five
// chances to wire four of them, which is how dragend came to be missing.
const windowDragHandlers = (on) => ({
  dragenter: preventing(on.onDragEnter),
  dragover: preventing(on.onDragOver),
  dragleave: on.onDragLeave,
  dragend: on.onDragEnd,
  drop: preventing(on.onDrop)
})

// Window-level diff drop. A dragenter/leave depth counter avoids child-element
// flicker; `suppressed` stands it down while a dialog handles its own drops.
export function useWindowFileDrop(store, suppressed) {
  const depth = ref(0)
  const inWindow = ref(false)
  // Which flavour is in flight, so the overlay can say what will happen.
  /** @type {import('vue').Ref<'files'|'snippet'|'diff'>} */
  const dragKind = ref('files')
  // A file may land anywhere; a ROW — snippet or diff — becomes the comparison,
  // so it only counts over the column that will host it and the overlay must
  // not promise "drop to compare" outside it.
  const needsDiffRegion = computed(() => dragKind.value !== 'files')
  const overDiff = ref(false)
  const active = computed(() => inWindow.value && (!needsDiffRegion.value || overDiff.value))

  function reset() {
    depth.value = 0
    inWindow.value = false
    dragKind.value = 'files'
    overDiff.value = false
  }

  // Never gate this: a snippet drag STARTS in the sidebar, so an enter skipped
  // there while dragleave still decremented unbalanced the counter.
  function onDragEnter(e) {
    if (!hasDroppablePayload(e) || suppressed.value) return
    depth.value += 1
    inWindow.value = true
    dragKind.value = dragKindOf(e)
  }
  // Where the pointer IS belongs to dragover: it fires continuously with the
  // element actually under it, which dragenter does not.
  const onDragOver = (e) => {
    if (needsDiffRegion.value) overDiff.value = isInDiffRegion(e)
  }
  function onDragLeave() {
    depth.value = Math.max(0, depth.value - 1)
    if (depth.value === 0) reset()
  }
  // Escape cancels a drag: Chromium then fires dragend and nothing else.
  const onDragEnd = reset
  async function onDrop(e) {
    reset()
    if (suppressed.value) return
    await routeDrop(e, store)
  }

  const on = { onDragEnter, onDragOver, onDragLeave, onDragEnd, onDrop }
  return { active, handlers: windowDragHandlers(on), ...on, dragKind, needsDiffRegion }
}
