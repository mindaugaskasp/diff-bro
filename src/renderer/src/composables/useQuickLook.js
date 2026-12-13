import { ref } from 'vue'
import { useSnippetStore } from '../../../App/Renderer/useSnippetStore'
import {
  isSelectableRow,
  useComposeSheet,
  useLauncherHandoff,
  useLauncherRows
} from '../../../Modules/QuickLook/renderer'
import { useRowKeys } from '../../../Shared/Ui/useRowKeys'
import {
  composeLanguages,
  handoffPorts,
  launcherSources
} from '../../../App/Renderer/launcherPorts'

// State for the floating quick look-up. The launcher stays lightweight (no
// Monaco/Mermaid) so a summon is instant — it lists snippets and the inline
// convert tools only; diffs stay in the main window.

// → drills into the tools section, or into a tool; ← closes the section again.
function toolsDrill({ current, selected, toolsOpen, toggleTools, choose }) {
  function hasExpanded() {
    const it = current.value
    if (it?.kind === 'tools') {
      toolsOpen.value = true
      selected.value += 1
      return true
    }
    if (it?.kind === 'command') {
      choose(selected.value)
      return true
    }
    return false
  }
  function hasCollapsed() {
    if (!toolsOpen.value) return false
    toggleTools()
    return true
  }
  return { hasExpanded, hasCollapsed }
}

export function useQuickLook() {
  const snippets = useSnippetStore()
  const query = ref('')
  const selected = ref(0)

  const {
    results,
    current,
    isToolsOpen: toolsOpen,
    toggleTools,
    reset
  } = useLauncherRows(launcherSources(snippets), query, selected)
  // A convert tool opens the inline panel; a snippet/diff opens in the main
  // window. Convert never raises the app — the whole point of doing it here.
  const convertTool = ref(null) // { id, name, panel } | null
  // Never cleared: keeps the panel mounted (and its input) after you back out.
  const lastTool = ref(null)
  function exitConvert() {
    convertTool.value = null
  }

  const compose = useComposeSheet({ library: snippets, languages: composeLanguages, current })
  const startCompose = () => compose.open({ name: query.value.trim() })

  const openInApp = (it) => window.api.quickLookOpen({ kind: it.kind, id: it.id })

  // A secret or a main-window-only language opens in the main window instead.
  function choose(i) {
    const it = results.value[i]
    if (!it) return
    if (it.kind === 'tools') return toggleTools()
    if (it.kind === 'create') return startCompose()
    if (it.kind === 'command') {
      convertTool.value = { id: it.id, name: it.name, panel: it.panel }
      lastTool.value = convertTool.value
      return
    }
    if (it.kind === 'snippet' && compose.canEdit.value) return compose.editCurrent()
    openInApp(it)
  }

  async function openFromSheet() {
    const unsaved = compose.isDirty.value || !compose.isEditing.value
    const id = unsaved ? await compose.save() : compose.editingId.value
    if (id) openInApp({ kind: 'snippet', id })
  }

  function open(i) {
    const it = results.value[i]
    if (it && (it.kind === 'snippet' || it.kind === 'diff')) openInApp(it)
  }

  const handoff = useLauncherHandoff(handoffPorts(snippets), results)
  const { isClosing: closing, isCopied: copied, copiedName, copiedIndex, copy } = handoff
  const dismiss = () => handoff.animateOut()

  // Separate Pinia instance from the main window — re-read the snippet library on
  // each summon to reflect changes made there.
  //
  // A summon is otherwise a fresh start, EXCEPT where the card holds work: a
  // draft mid-sentence or a tool panel mid-conversion. Two presses of the chord
  // in a row is how the launcher is dismissed and brought back, and it used to
  // throw both away.
  function refresh() {
    snippets.reload()
    if (compose.isDirty.value || convertTool.value) return
    query.value = ''
    reset()
    handoff.reset()
    convertTool.value = null
    compose.cancel()
  }

  const { onKeydown } = useRowKeys({
    count: () => results.value.length,
    selected,
    onChoose: choose,
    onDismiss: dismiss,
    onCopy: copy,
    onOpen: open,
    onNew: startCompose,
    isSelectable: (i) => isSelectableRow(results.value[i]),
    ...toolsDrill({ current, selected, toolsOpen, toggleTools, choose })
  })

  return {
    query,
    selected,
    results,
    current,
    toolsOpen,
    choose,
    open,
    openFromSheet,
    copy,
    copied,
    copiedName,
    copiedIndex,
    closing,
    dismiss,
    refresh,
    onKeydown,
    convertTool,
    lastTool,
    exitConvert,
    compose
  }
}
