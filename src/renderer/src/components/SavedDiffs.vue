<script setup>
import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
import { useVaultStore } from '../../../App/Renderer/useVaultStore'
import { useSidebarResize } from '../../../App/Renderer/useSidebarResize'
import { useSidebarTags } from '../../../App/Renderer/snippetComposables'
import HomePanel from '../../../App/Renderer/HomePanel.vue'
import DiffsPanel from '../../../App/Renderer/DiffsPanel.vue'
import SnippetsPanel from '../../../App/Renderer/SnippetsPanel.vue'
import { ToolsSection } from '../../../Modules/TextTools/renderer'
import { SidebarEdge } from '../../../Modules/Settings/renderer'
import { useToolsStore } from '../../../App/Renderer/useToolsStore'
import { useCommands } from '../../../App/Renderer/useCommands'
import { KeysPanel } from '../../../App/Renderer/sharingViews'
import { SidebarSearch, TagManagePopover } from '../../../Modules/Snippets/renderer'
import AppIcon from '../../../Shared/Ui/AppIcon.vue'
import SidebarNav from '../../../App/Renderer/SettingsSidebarNav.vue'
import SidebarNotice from '../../../Shared/Ui/SidebarNotice.vue'
import { useSettingsStore } from '../../../App/Renderer/useSettingsStore'
import { useUiStore } from '../../../App/Renderer/useUiStore'
import { useSnippetStore } from '../../../App/Renderer/useSnippetStore'

const vault = useVaultStore()
const settings = useSettingsStore()
const ui = useUiStore()
const tags = useSidebarTags()
const size = useSidebarResize()

const aside = ref(null)
// Published so the toolbar's key buttons can centre on this column.
let observer = null
onMounted(() => {
  observer = new ResizeObserver(([entry]) =>
    document.documentElement.style.setProperty('--sidebar-w', `${entry.contentRect.width}px`)
  )
  if (aside.value) observer.observe(aside.value)
})
onBeforeUnmount(() => observer?.disconnect())

let timer = null
onMounted(() => {
  vault.tick()
  // 1 s tick keeps the countdowns live and purges entries the moment they expire.
  timer = setInterval(() => vault.tick(), 1000)
})
onBeforeUnmount(() => clearInterval(timer))

const PANEL_VIEW = {
  home: HomePanel,
  diffs: DiffsPanel,
  snippets: SnippetsPanel,
  tools: ToolsSection,
  keys: KeysPanel
}
const panel = computed(() => settings.sidebarPanel)
const filterable = computed(() => panel.value === 'diffs' || panel.value === 'snippets')
// A leading # is choosing a tag scope, not searching for "#…".
const search = computed(() => (ui.sidebarQuery.startsWith('#') ? '' : ui.sidebarQuery))
const toolsStore = useToolsStore()
const { run } = useCommands()
const panelProps = computed(() => {
  if (panel.value === 'home') return { search: search.value }
  const filtered = { search: search.value, tags: filterable.value ? tags.active.value : [] }
  return panel.value === 'tools' ? { ...filtered, store: toolsStore, runCommand: run } : filtered
})
const SEARCH_KEY = {
  home: 'savedDiffs.searchIn.home',
  diffs: 'savedDiffs.searchIn.diffs',
  snippets: 'savedDiffs.searchIn.snippets',
  tools: 'savedDiffs.searchIn.tools',
  keys: 'savedDiffs.searchIn.keys'
}
const managing = ref('')
// The # chip in the search box: one tag path, kept as the sidebar's tag filter.
const scope = computed({
  get: () => tags.active.value[0] ?? '',
  set: (path) => (ui.sidebarTags = path ? [path] : [])
})
const snippetStore = useSnippetStore()
</script>

<template>
  <aside
    ref="aside"
    class="saved"
    :class="{ collapsed: settings.sidebarCollapsed, resizing: size.resizing.value }"
    :style="settings.sidebarCollapsed ? null : { width: `${size.width.value}px` }"
    data-tour="sidebar"
  >
    <SidebarEdge v-if="settings.sidebarCollapsed" :store="settings" is-collapsed />
    <div v-else class="usb-panel" :data-panel="panel">
      <SidebarNav />
      <div class="usb-controls band">
        <div class="usb-find band">
          <SidebarSearch
            v-model="ui.sidebarQuery"
            v-model:scope="scope"
            :placeholder="$t(SEARCH_KEY[panel])"
            :tags="filterable ? tags.namesIn(panel) : []"
          />
          <button
            v-if="panel === 'tools'"
            class="btn btn-icon usb-star"
            :data-tip="$t('tools.section.searchEveryTool')"
            :aria-label="$t('tools.section.searchEveryTool')"
            @click="ui.openToolsPalette()"
          >
            <AppIcon name="search" />
          </button>
        </div>
      </div>
      <TagManagePopover
        v-if="managing"
        :store="snippetStore"
        :name="managing"
        @close="managing = ''"
      />
      <div class="usb-scroll">
        <component :is="PANEL_VIEW[panel]" v-bind="panelProps" @manage-tag="managing = $event" />
      </div>
      <SidebarNotice :notice="ui.sidebarNotice" />
      <SidebarEdge :store="settings" @resize="size.start" />
    </div>
  </aside>
</template>

<style scoped src="./styles/SavedDiffs.css"></style>
