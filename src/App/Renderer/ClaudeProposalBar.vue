<script setup lang="ts">
import { computed } from 'vue'
import { ProposalBar } from '../../Modules/Claude/renderer'
import { useDiffStore } from '../../renderer/src/stores/diffStore.js'
import { useTabsStore } from '../../renderer/src/stores/tabsStore.js'
import { useUiStore } from '../../renderer/src/stores/uiStore.js'
import { reviewOf } from './reviewOf'
import { useClaudeStore } from './useClaudeStore'

const store = useClaudeStore()
const tabs = useTabsStore()
const review = computed(() => reviewOf(tabs.active))

// Accept is the ordinary save of the reader's own version.
function accept(): void {
  if (review.value.isSnippet) useUiStore().requestSnippetSave()
  else useDiffStore().showSaveDialog = true
}
</script>

<template>
  <ProposalBar :store="store" :review="review" @accept="accept" @close="tabs.close($event)" />
</template>
