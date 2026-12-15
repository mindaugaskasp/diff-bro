<script setup lang="ts">
import { computed, ref } from 'vue'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import type { ClaudeStore, Waiting } from './ClaudeStore'
import ProposalsDiscardAllDialog from './ProposalsDiscardAllDialog.vue'

// Claude's proposals atop Snippets or Diffs; it scrolls in its own height, so
// the library below never moves.
const props = defineProps<{
  store: ClaudeStore
  kind: 'snippet' | 'comparison'
  activeTabId: string | null
}>()

const isSelecting = ref(false)
const isConfirmingAll = ref(false)

const waiting = computed(() =>
  props.kind === 'snippet' ? props.store.snippetProposals() : props.store.diffProposals()
)
const chosenCount = computed(
  () => waiting.value.filter(({ id }) => props.store.selectedIds.includes(id)).length
)
const isOpen = (id: string): boolean =>
  props.activeTabId !== null && props.store.reviewing[props.activeTabId] === id
const metaOf = (proposal: Waiting): string =>
  proposal.kind === 'snippet' ? proposal.tags.join(', ') : ''

function toggleSelecting(): void {
  isSelecting.value = !isSelecting.value
  if (!isSelecting.value) props.store.clearSelected()
}
const pick = (proposal: Waiting): void => {
  if (isSelecting.value) props.store.toggleSelected(proposal.id)
  else void props.store.open(proposal.id)
}
async function acceptChosen(): Promise<void> {
  await props.store.acceptSelected()
  isSelecting.value = false
}
function discardChosen(): void {
  props.store.discardSelected()
  isSelecting.value = false
}
function discardAll(): void {
  isConfirmingAll.value = false
  props.store.discardAll(props.kind)
}
</script>

<template>
  <section v-if="waiting.length" class="proposals" :aria-label="$t('claude.proposals.label')">
    <header class="pg-head band">
      <AppIcon name="sparkle" class="pg-glyph" />
      <span class="pg-title">{{ $t('claude.proposals.label') }}</span>
      <span class="count-chip">{{ waiting.length }}</span>
      <button
        v-if="waiting.length > 1 && !isSelecting"
        type="button"
        class="btn btn-sm btn-ghost"
        @click="isConfirmingAll = true"
      >
        {{ $t('claude.proposals.discardAll') }}
      </button>
      <button type="button" class="btn btn-sm" @click="toggleSelecting">
        {{ isSelecting ? $t('claude.proposals.done') : $t('claude.proposals.select') }}
      </button>
    </header>
    <div v-if="isSelecting" class="pg-selection band">
      <span class="pg-count">{{ $t('claude.proposals.selected', { n: chosenCount }) }}</span>
      <button
        type="button"
        class="btn btn-sm btn-ghost"
        :disabled="!chosenCount"
        @click="discardChosen"
      >
        {{ $t('claude.proposals.discardN', { n: chosenCount }) }}
      </button>
      <button
        type="button"
        class="btn btn-sm btn-primary"
        :disabled="!chosenCount"
        @click="acceptChosen"
      >
        {{ $t('claude.proposals.acceptN', { n: chosenCount }) }}
      </button>
    </div>
    <ul class="pg-list">
      <li
        v-for="proposal in waiting"
        :key="proposal.id"
        class="pg-row"
        :class="{ open: isOpen(proposal.id) }"
      >
        <button type="button" class="pg-entry" :data-id="proposal.id" @click="pick(proposal)">
          <input
            v-if="isSelecting"
            type="checkbox"
            class="pg-check"
            tabindex="-1"
            :checked="store.selectedIds.includes(proposal.id)"
            :aria-label="proposal.name"
          />
          <span class="glyph-well pg-well" data-hue="received"><AppIcon name="sparkle" /></span>
          <span class="row-2-text">
            <span class="row-2-name">{{ proposal.name }}</span>
            <span v-if="metaOf(proposal)" class="row-2-meta">{{ metaOf(proposal) }}</span>
          </span>
        </button>
      </li>
    </ul>
    <ProposalsDiscardAllDialog
      v-if="isConfirmingAll"
      :count="waiting.length"
      @confirm="discardAll"
      @cancel="isConfirmingAll = false"
    />
  </section>
</template>

<style scoped src="./Styles/ProposalsGroup.css"></style>
