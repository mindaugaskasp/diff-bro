<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import DialogShell from '../../../Shared/Ui/Dialog/DialogShell.vue'
import type { SharingStore } from './SharingStore'
import TrustedKeyList from './TrustedKeyList.vue'

const props = defineProps<{ store: SharingStore }>()
const editingCount = ref(0)

const close = (): void => {
  props.store.closeTrusted()
}

// Escape belongs to a row that is being edited before it belongs here.
function onEscape(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || editingCount.value > 0) return
  event.stopPropagation()
  close()
}
onMounted(() => {
  window.addEventListener('keydown', onEscape, true)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onEscape, true)
})
</script>

<template>
  <DialogShell
    width="480px"
    :title="$t('share.trustedKeysDialog.trustedKeys')"
    :should-close-on-escape="false"
    @close="close"
  >
    <p class="dialog-note">{{ $t('share.trustedKeysDialog.publicKeysOfPeopleYou') }}</p>
    <p v-if="!store.trusted.length" class="empty">
      <i18n-t keypath="share.trustedKeysDialog.noKeysYet" tag="span">
        <template #ext><code>.diffbrokey</code></template>
      </i18n-t>
    </p>
    <TrustedKeyList
      :store="store"
      class="dialog-scroller"
      @editing="editingCount += $event ? 1 : -1"
    />
    <template #actions>
      <button class="btn btn-ghost" @click="close">{{ $t('common.close') }}</button>
      <button class="btn btn-primary" @click="store.addKey()">
        {{ $t('share.trustedKeysDialog.addKey') }}
      </button>
    </template>
  </DialogShell>
</template>

<style scoped src="./Styles/TrustedKeysDialog.css"></style>
