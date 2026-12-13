<script setup lang="ts">
import { computed, watch } from 'vue'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import type { LanStore } from './LanStore'
import type { ReceivedTab } from './ReceivedTab'

const props = defineProps<{ store: LanStore; tab: ReceivedTab }>()
// Save is the ordinary save of what was received; close shuts the tab.
const emit = defineEmits<{ save: []; close: [tabId: string] }>()

const received = computed(() =>
  props.tab.tabId === null ? null : (props.store.received[props.tab.tabId] ?? null)
)

watch(
  () => props.tab.savedId,
  (savedId) => {
    const { tabId } = props.tab
    if (savedId !== null && received.value && tabId !== null) props.store.forgetReceived(tabId)
  }
)

function discard(): void {
  const { tabId } = props.tab
  if (tabId === null) return
  props.store.forgetReceived(tabId)
  emit('close', tabId)
}
</script>

<template>
  <div
    v-if="received"
    class="received-band band"
    role="region"
    :aria-label="$t('lan.received.from', { name: received.from })"
  >
    <span class="glyph-well" data-hue="received"
      ><AppIcon :name="tab.isSnippet ? 'code' : 'diff'"
    /></span>
    <span class="rb-text">{{ $t('lan.received.from', { name: received.from }) }}</span>
    <button type="button" class="btn btn-ghost" @click="discard">
      {{ $t('lan.received.discard') }}
    </button>
    <button type="button" class="btn btn-primary" @click="emit('save')">
      {{ $t(tab.isSnippet ? 'lan.received.saveSnippet' : 'lan.received.saveDiff') }}
    </button>
  </div>
</template>

<style scoped src="./Styles/ReceivedBar.css"></style>
