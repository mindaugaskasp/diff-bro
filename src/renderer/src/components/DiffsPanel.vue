<script setup>
import { ref, watch } from 'vue'
import { useVaultStore } from '../../../App/Renderer/useVaultStore'
import { useUiStore } from '../../../App/Renderer/useUiStore'
import DiffsWhoseSwitch from '../../../Shared/Ui/DiffsWhoseSwitch.vue'
import { useDiffRows } from '../../../App/Renderer/useDiffRows'
import { DIFF_GROUPS } from '../../../App/Renderer/diffGroups'
import SavedDiffsSection from '../../../App/Renderer/SavedDiffsSection.vue'
import ExternalDiffsSection from '../../../App/Renderer/ExternalDiffsSection.vue'
import { ProposalsGroup } from '../../../App/Renderer/claudeViews'

defineEmits(['manageTag'])
const props = defineProps({
  search: { type: String, default: '' },
  /** @type {import('vue').PropType<string[]>} */
  tags: { type: Array, default: () => [] }
})

const vault = useVaultStore()
const ui = useUiStore()
const whose = ref('mine')
watch(
  () => ui.lastCreatedRowId,
  (id) => {
    const entry = vault.entries.find((e) => e.id === id)
    if (entry) whose.value = entry.from ? 'received' : 'mine'
  },
  { immediate: true }
)
const mine = useDiffRows(() => props, DIFF_GROUPS.own).rows
const received = useDiffRows(() => props, DIFF_GROUPS.received).rows
</script>

<template>
  <div class="diffs-panel">
    <SavedDiffsSection
      v-if="whose === 'mine'"
      data-section="saved"
      :search="search"
      :tags="tags"
      @manage-tag="$emit('manageTag', $event)"
    >
      <template #title>
        <DiffsWhoseSwitch v-model:whose="whose" :mine="mine.length" :received="received.length" />
      </template>
      <template #lead><ProposalsGroup kind="comparison" /></template>
    </SavedDiffsSection>
    <ExternalDiffsSection v-else data-section="external" :search="search" :tags="tags">
      <template #title>
        <DiffsWhoseSwitch v-model:whose="whose" :mine="mine.length" :received="received.length" />
      </template>
    </ExternalDiffsSection>
  </div>
</template>

<style scoped src="./styles/DiffsPanel.css"></style>
