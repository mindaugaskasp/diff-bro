<script setup lang="ts">
import { computed } from 'vue'
import type { ClaudeStore, Verb } from './ClaudeStore'

// The one way back from an accept or discard, until the proposal leaves the inbox.
const props = defineProps<{ store: ClaudeStore }>()

const KEYS: Readonly<Record<Verb, { one: string; many: string }>> = {
  accepted: { one: 'claude.undo.acceptedOne', many: 'claude.undo.acceptedMany' },
  discarded: { one: 'claude.undo.discardedOne', many: 'claude.undo.discardedMany' }
}
const message = computed(() => {
  const { undoable } = props.store
  if (!undoable) return null
  const { verb, count, name } = undoable
  return { key: count === 1 ? KEYS[verb].one : KEYS[verb].many, named: { name, n: count } }
})
</script>

<template>
  <transition name="fade">
    <div v-if="message" class="notice proposal-undo" role="status">
      <span>{{ $t(message.key, message.named) }}</span>
      <button type="button" class="btn btn-sm" @click="store.undo()">
        {{ $t('claude.undo.undo') }}
      </button>
    </div>
  </transition>
</template>

<style scoped src="./Styles/ProposalUndoNotice.css"></style>
