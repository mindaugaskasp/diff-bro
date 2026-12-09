import { computed, ref, watch } from 'vue'
import { languageOf } from '../stores/snippetStore'
import { rank, resultRows, selectableIndex, snippetRows } from '../utils/quickLook'
import { convertItems } from '../utils/quickLookCommands'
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
  const snippetItems = computed(() => snippetRows(snippets.entries, languageOf))
  const toolItems = computed(() => rank(query.value, convertItems(t)))
  const recentTools = ref(storedRecentTools())
  // A matching query opens the section so search still finds a tool.
  const toolsOpen = ref(false)
  const results = computed(() =>
    resultRows({
      query: query.value,
      matchedTools: toolItems.value,
      snippets: snippetItems.value,
      toolsOpen: toolsOpen.value,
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
  // Collapsing shrinks the list — bring the selection back onto a row, but
  // never yank it to the top the way a fresh query does.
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
