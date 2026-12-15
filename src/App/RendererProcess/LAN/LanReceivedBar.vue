<script setup lang="ts">
import { computed } from 'vue'
import { ReceivedBar } from '../../../Modules/LAN/renderer'
import { useDiffStore } from '../Comparison/useDiffStore'
import { useTabsStore } from '../Tabs/useTabsStore'
import { useUiStore } from '../Window/useUiStore'
import { reviewOf } from '../Claude/reviewOf'
import { useLanStore } from './useLanStore'

const store = useLanStore()
const tabs = useTabsStore()
const tab = computed(() => reviewOf(tabs.activeTab))

// Save is the ordinary save of what the tab holds.
function requestSave(): void {
  if (tab.value.isSnippet) useUiStore().requestSnippetSave()
  else useDiffStore().showSaveDialog = true
}
</script>

<template>
  <ReceivedBar :store="store" :tab="tab" @save="requestSave" @close="tabs.close($event)" />
</template>
