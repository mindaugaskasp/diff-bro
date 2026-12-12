<script setup lang="ts">
import { computed } from 'vue'
import { ReceivedBar } from '../../Modules/LAN/renderer'
import { useDiffStore } from '../../renderer/src/stores/diffStore.js'
import { useTabsStore } from '../../renderer/src/stores/tabsStore.js'
import { useUiStore } from '../../renderer/src/stores/uiStore.js'
import { reviewOf } from './reviewOf'
import { useLanStore } from './useLanStore'

const store = useLanStore()
const tabs = useTabsStore()
const tab = computed(() => reviewOf(tabs.active))

// Save is the ordinary save of what the tab holds.
function requestSave(): void {
  if (tab.value.isSnippet) useUiStore().requestSnippetSave()
  else useDiffStore().showSaveDialog = true
}
</script>

<template>
  <ReceivedBar :store="store" :tab="tab" @save="requestSave" @close="tabs.close($event)" />
</template>
