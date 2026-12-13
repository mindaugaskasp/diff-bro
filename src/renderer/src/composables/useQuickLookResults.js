import { computed, ref, watch } from 'vue'
import { isSecret, languageOf } from '../../../Modules/Snippets/renderer'
import {
  convertRows,
  listedRows,
  selectableIndex,
  snippetRows
} from '../../../Modules/QuickLook/renderer'
import { toolById } from '../../../Modules/TextTools/renderer'
import { rankedMatches } from '../../../Shared/Ui/rankedMatches'
import { loadPersistedJson } from '../persist'
import { t } from '../i18n'

// The launcher has no settings store of its own; the main window writes this list.
const storedRecentTools = () => {
  const ids = loadPersistedJson('settings').recentTools
  return Array.isArray(ids) ? ids : []
}

/**
 * The launcher's rows and where the selection may rest among them.
 * @param {object} o
 * @param {{ entries: object[] }} o.snippets
 * @param {import('vue').Ref<string>} o.query
 * @param {import('vue').Ref<number>} o.selected
 */
export function useQuickLookResults({ snippets, query, selected }) {
  const snippetItems = computed(() => snippetRows(snippets.entries, { languageOf, isSecret }))
  const toolItems = computed(() =>
    rankedMatches(query.value, convertRows({ translate: t, toolOf: toolById }))
  )
  const recentTools = ref(storedRecentTools())
  const toolsOpen = ref(false)
  const results = computed(() =>
    listedRows({
      query: query.value,
      matchedTools: toolItems.value,
      snippets: snippetItems.value,
      isToolsOpen: toolsOpen.value,
      recentTools: recentTools.value
    })
  )
  const current = computed(() => results.value[selected.value] ?? null)
  const toolsIndex = () => results.value.findIndex((r) => r.kind === 'tools')
  const land = (index) => (selected.value = selectableIndex(results.value, index))

  watch(query, () => {
    const open = query.value.trim() !== '' && toolItems.value.length > 0
    toolsOpen.value = open
    // A tool-matching search lands on the first tool, just past the header.
    land(open ? 1 : 0)
  })
  // A shrinking list keeps the selection near where it was; only a new query sends it to the top.
  watch(results, () => land(selected.value), { immediate: true })

  function toggleTools() {
    toolsOpen.value = !toolsOpen.value
    if (!toolsOpen.value) selected.value = toolsIndex()
  }
  function reset() {
    recentTools.value = storedRecentTools()
    toolsOpen.value = false
    land(0)
  }

  return { results, current, toolsOpen, toggleTools, land, reset }
}
