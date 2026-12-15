<script setup lang="ts">
import { computed } from 'vue'
import DialogShell from '../../../../Shared/Ui/Dialog/DialogShell.vue'
import { t } from '../../../../Shared/Ui/Locale/t'
import type { ComparisonStore } from '../ComparisonStore/ComparisonStore'

// Asks before a comparison that is not saved is replaced; a saved one is
// replaced without asking.
const props = defineProps<{ store: ComparisonStore }>()

const SIDE_KEYS = {
  left: 'replaceDiffDialog.incomingLeft',
  right: 'replaceDiffDialog.incomingRight'
} as const

const pick = computed(() => props.store.pendingPick)
const current = computed(
  () => `${props.store.left?.name ?? '?'} ↔ ${props.store.right?.name ?? '?'}`
)
const incoming = computed(() => {
  if (pick.value) return t(SIDE_KEYS[pick.value.side])
  const isPair = (props.store.pendingReplace?.length ?? 0) >= 2
  return t(isPair ? 'replaceDiffDialog.incomingTwo' : 'replaceDiffDialog.incomingOne')
})

function cancel(): void {
  if (pick.value) props.store.cancelPick()
  else props.store.cancelReplace()
}
function keepFirst(): void {
  if (pick.value) props.store.pickAfterSaving()
  else props.store.replaceAfterSaving()
}
async function replace(): Promise<void> {
  if (pick.value) props.store.confirmPick()
  else await props.store.confirmReplace()
}
</script>

<template>
  <DialogShell
    width="420px"
    :title="$t('replaceDiffDialog.replaceCurrentComparison')"
    @close="cancel"
  >
    <p class="dialog-note">
      <i18n-t keypath="replaceDiffDialog.willDiscard" tag="span">
        <template #incoming>{{ incoming }}</template>
        <template #current
          ><code>{{ current }}</code></template
        >
      </i18n-t>
    </p>
    <template #actions>
      <button class="btn" @click="cancel">{{ $t('common.cancel') }}</button>
      <span class="spacer" />
      <button class="btn" @click="keepFirst">{{ $t('replaceDiffDialog.saveFirst') }}</button>
      <button class="btn btn-destructive" @click="replace">
        {{ $t('replaceDiffDialog.replaceAnyway') }}
      </button>
    </template>
  </DialogShell>
</template>

<style scoped src="../Styles/ReplaceDiffDialog.css"></style>
