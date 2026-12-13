<script setup lang="ts">
import { computed, watch } from 'vue'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import type { ClaudeStore } from './ClaudeStore'
import type { Review } from './Review'

const props = defineProps<{ store: ClaudeStore; review: Review }>()
// Accept is the ordinary save of the reader's own version; close shuts the tab.
const emit = defineEmits<{ accept: []; close: [tabId: string] }>()

const proposalId = computed(() =>
  props.review.tabId === null ? null : (props.store.reviewing[props.review.tabId] ?? null)
)
const proposal = computed(
  () => props.store.inbox.find((waiting) => waiting.id === proposalId.value) ?? null
)

watch(
  () => props.review.savedId,
  (savedId) => {
    const { tabId } = props.review
    if (savedId === null || proposalId.value === null || tabId === null) return
    props.store.settleAccepted(proposalId.value, savedId)
    props.store.stopReviewing(tabId)
  }
)

function discard(): void {
  const { tabId } = props.review
  if (tabId === null || proposalId.value === null) return
  props.store.discard(proposalId.value)
  props.store.stopReviewing(tabId)
  emit('close', tabId)
}
</script>

<template>
  <div
    v-if="proposalId"
    class="received-band band"
    role="region"
    :aria-label="$t('claude.bar.title')"
  >
    <span class="glyph-well" data-hue="received"><AppIcon name="sparkle" /></span>
    <span class="pb-text">
      <strong class="pb-title">{{ $t('claude.bar.title') }}</strong>
      <span v-if="proposal?.note" class="pb-note">{{
        $t('claude.bar.note', { note: proposal.note })
      }}</span>
    </span>
    <button type="button" class="btn btn-ghost" @click="discard">
      {{ $t('claude.bar.discard') }}
    </button>
    <button type="button" class="btn btn-primary" @click="emit('accept')">
      {{ review.isSnippet ? $t('claude.bar.acceptSnippet') : $t('claude.bar.acceptDiff') }}
    </button>
  </div>
</template>

<style scoped src="./Styles/ProposalBar.css"></style>
