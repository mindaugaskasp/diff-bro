<script setup lang="ts">
import { computed, ref } from 'vue'
import { SidebarEdge } from '../../../Modules/Settings/renderer'
import { SidebarSearch, TagManagePopover } from '../../../Modules/Snippets/renderer'
import { ToolsSection } from '../../../Modules/TextTools/renderer'
import SidebarNotice from '../../../Shared/Ui/Sidebar/SidebarNotice.vue'
import type { TagManaging } from '../../../Shared/Ui/Sidebar/TagManaging'
import DiffsPanel from '../Vault/DiffsPanel.vue'
import HomePanel from '../Home/HomePanel.vue'
import SidebarNav from '../Settings/SettingsSidebarNav.vue'
import { KeysPanel } from '../Sharing/sharingViews'
import { sidebarSearchKey } from './sidebarSearchKey'
import { useSidebarTags } from '../Snippets/snippetComposables'
import SnippetsPanel from '../Snippets/SnippetsPanel.vue'
import { useCommands } from '../Command/useCommands'
import { useSettingsStore } from '../Settings/useSettingsStore'
import { useSidebarResize } from './useSidebarResize'
import { useSnapOnRepeat } from './useSnapOnRepeat'
import { useSnippetStore } from '../Snippets/useSnippetStore'
import { useToolsStore } from '../TextTools/useToolsStore'
import { useUiStore } from '../Window/useUiStore'
import { useVaultClock } from '../Vault/useVaultClock'
import { useVaultStore } from '../Vault/useVaultStore'

const vault = useVaultStore()
const settings = useSettingsStore()
const shell = useUiStore()
const tags = useSidebarTags()
const size = useSidebarResize()

useVaultClock(vault)

const panel = computed(() => settings.sidebarPanel)
const isFilterable = computed(() => ['home', 'diffs', 'snippets'].includes(panel.value))
// A leading # is choosing a tag scope, not searching for "#…".
const search = computed(() => (shell.sidebarQuery.startsWith('#') ? '' : shell.sidebarQuery))
const toolsStore = useToolsStore()
const { run } = useCommands()
const managing = ref<TagManaging | null>(null)
// The # chip in the search box: one tag path, kept as the sidebar's tag filter.
const scope = computed({
  get: () => tags.active.value[0] ?? '',
  set: (path: string) => {
    shell.sidebarTags = path ? [path] : []
  }
})
const snippetStore = useSnippetStore()
const isSnapping = useSnapOnRepeat(() => settings.sidebarCollapsed)
</script>

<template>
  <aside
    class="saved"
    :class="{
      collapsed: settings.sidebarCollapsed,
      resizing: size.resizing.value,
      snapping: isSnapping
    }"
    :style="settings.sidebarCollapsed ? undefined : { width: `${size.width.value}px` }"
    data-tour="sidebar"
  >
    <SidebarEdge v-if="settings.sidebarCollapsed" :store="settings" is-collapsed />
    <div v-else class="usb-panel" :data-panel="panel">
      <SidebarNav />
      <div class="usb-controls band">
        <div class="usb-find band">
          <SidebarSearch
            v-model="shell.sidebarQuery"
            v-model:scope="scope"
            :placeholder="$t(sidebarSearchKey(panel))"
            :tags="isFilterable ? tags.namesIn(panel) : []"
            :counts="tags.countsIn(panel)"
            :color-of="snippetStore.colorOf"
          />
        </div>
      </div>
      <TagManagePopover
        v-if="managing"
        :store="snippetStore"
        :name="managing.path"
        :anchor="managing.anchor"
        @close="managing = null"
      />
      <div class="usb-scroll">
        <HomePanel v-if="panel === 'home'" :search="search" :tags="tags.active.value" />
        <DiffsPanel
          v-else-if="panel === 'diffs'"
          :search="search"
          :tags="tags.active.value"
          @manage-tag="managing = $event"
        />
        <SnippetsPanel
          v-else-if="panel === 'snippets'"
          :search="search"
          :tags="tags.active.value"
          @manage-tag="managing = $event"
        />
        <ToolsSection
          v-else-if="panel === 'tools'"
          :search="search"
          :store="toolsStore"
          :run-command="run"
          @clear-search="shell.sidebarQuery = ''"
        />
        <KeysPanel v-else :search="search" />
      </div>
      <SidebarNotice :notice="shell.sidebarNotice" />
      <SidebarEdge :store="settings" @resize="size.start" />
    </div>
  </aside>
</template>

<style scoped src="./Styles/SavedDiffs.css"></style>
