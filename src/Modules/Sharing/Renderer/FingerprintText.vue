<script setup lang="ts">
import { computed } from 'vue'
import { groupedFingerprint } from '../Domain/PublicKey/groupedFingerprint'

const props = defineProps<{ fingerprint: string }>()
const grouped = computed(() => groupedFingerprint(props.fingerprint))

// The groups are for the eye: a copy takes the fingerprint as it is.
function copyBare(event: ClipboardEvent): void {
  if (!event.clipboardData) return
  event.clipboardData.setData('text/plain', props.fingerprint)
  event.preventDefault()
}
</script>

<template>
  <span class="fingerprint" @copy="copyBare">{{ grouped }}</span>
</template>
