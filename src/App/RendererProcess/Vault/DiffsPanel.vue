<script setup lang="ts">
import { ref, watch } from 'vue'
import DiffsWhoseSwitch from '../../../Shared/Ui/Sidebar/DiffsWhoseSwitch.vue'
import { ProposalsGroup } from '../Claude/claudeViews'
import { DIFF_GROUPS } from './diffGroups'
import ExternalDiffsSection from './ExternalDiffsSection.vue'
import SavedDiffsSection from './SavedDiffsSection.vue'
import { useDiffRows } from './useDiffRows'
import { useUiStore } from '../Window/useUiStore'
import { useVaultStore } from './useVaultStore'
import type { TagManaging } from '../../../Shared/Ui/Sidebar/TagManaging'

defineEmits<{ manageTag: [managing: TagManaging] }>()
const props = withDefaults(defineProps<{ search?: string; tags?: readonly string[] }>(), {
  search: '',
  tags: () => []
})

const vault = useVaultStore()
const shell = useUiStore()
const whose = ref('mine')
watch(
  () => shell.lastCreatedRowId,
  (id) => {
    const entry = vault.entries.find((saved) => saved.id === id)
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

<style scoped src="./Styles/DiffsPanel.css"></style>
