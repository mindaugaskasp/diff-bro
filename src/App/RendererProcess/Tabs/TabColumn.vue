<script setup lang="ts">
import { ref, watch } from 'vue'
import { clampTabColumnWidth } from '../../../Modules/Settings/renderer'
import { TAB_DRAG_TYPE } from '../../../Modules/Snippets/renderer'
import { TabBar, startTabDrag } from '../../../Modules/Tabs/renderer'
import { MOD } from '../../../Shared/Ui/Keyboard/mod'
import { useSettingsStore } from '../Settings/useSettingsStore'
import { useEdgeDrag } from '../Sidebar/useEdgeDrag'
import { useTabsStore } from './useTabsStore'

// The open tabs as a column at one side of the comparison, as wide as it was left.
const props = defineProps<{ side: 'left' | 'right' }>()
const tabs = useTabsStore()
const settings = useSettingsStore()
const width = ref(settings.tabColumnWidth)
watch(
  () => settings.tabColumnWidth,
  (kept) => {
    width.value = kept
  }
)
// The grip is on the edge that faces the comparison, so a drag towards it widens.
const { start } = useEdgeDrag({
  width,
  widthAfter: (from, moved) => clampTabColumnWidth(from + (props.side === 'left' ? moved : -moved)),
  keep: () => {
    settings.setTabColumnWidth(width.value)
  }
})
</script>

<template>
  <aside
    v-if="tabs.isVisible"
    class="tab-column"
    :class="side"
    :style="{ width: `${width}px` }"
    :aria-label="$t('tabColumn.label')"
  >
    <button
      class="tab-grip edge-grip"
      :aria-label="$t('tabColumn.resize')"
      :data-tip="$t('tabColumn.resizeTip')"
      @pointerdown="start"
      @dblclick="settings.setTabColumnWidth(null)"
    ></button>
    <TabBar
      :store="tabs"
      :mod="MOD"
      is-column
      @drag="(dragged, tabId) => startTabDrag(dragged, tabId, TAB_DRAG_TYPE)"
    />
  </aside>
</template>

<style scoped src="./Styles/TabColumn.css"></style>
