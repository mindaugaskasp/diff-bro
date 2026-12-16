<script setup lang="ts">
import { onMounted, ref } from 'vue'
import DialogShell from '../../../Shared/Ui/Dialog/DialogShell.vue'
import FingerprintText from './FingerprintText.vue'
import type { SharingStore } from './SharingStore'

const props = defineProps<{ store: SharingStore }>()
const isBusy = ref(false)
const retired = ref(0)
// The new key's fingerprint, once the key is replaced.
const replacedBy = ref<string | null>(null)
const isDestroyConfirmed = ref(false)

async function refresh(): Promise<void> {
  retired.value = await props.store.retiredCount()
}
onMounted(refresh)

async function rotate(): Promise<void> {
  isBusy.value = true
  replacedBy.value = (await props.store.rotateKey()) ?? replacedBy.value
  isBusy.value = false
  await refresh()
}

async function destroy(): Promise<void> {
  isBusy.value = true
  await props.store.destroyRetired()
  isBusy.value = false
  isDestroyConfirmed.value = false
  await refresh()
}

const close = (): void => {
  props.store.closeRotate()
}
</script>

<template>
  <DialogShell size="medium" :title="$t('share.rotateKeyDialog.replaceMyKey')" @close="close">
    <template v-if="replacedBy">
      <i18n-t keypath="share.rotateKeyDialog.doneNote" tag="p" class="dialog-note">
        <template #fp
          ><strong class="fp"><FingerprintText :fingerprint="replacedBy" /></strong
        ></template>
      </i18n-t>
    </template>

    <template v-else>
      <p class="dialog-note">
        {{ $t('share.rotateKeyDialog.aNewKeyTakesOver') }}
      </p>
      <i18n-t keypath="share.rotateKeyDialog.alreadyShared" tag="p" class="dialog-note">
        <template #shared
          ><em>{{ $t('share.rotateKeyDialog.alreadySharedEm') }}</em></template
        >
        <template #their
          ><em>{{ $t('share.rotateKeyDialog.their') }}</em></template
        >
      </i18n-t>
      <p class="dialog-note">{{ $t('share.rotateKeyDialog.doThisIfYourMachine') }}</p>
    </template>

    <div v-if="retired" class="retired">
      <p class="dialog-note">{{ $t('share.rotateKeyDialog.retiredKept', retired) }}</p>
      <label class="also">
        <input v-model="isDestroyConfirmed" type="checkbox" />
        <span>{{ $t('share.rotateKeyDialog.understandDestroy', retired) }}</span>
      </label>
      <button
        class="btn btn-sm btn-destructive"
        :disabled="!isDestroyConfirmed || isBusy"
        @click="destroy"
      >
        {{ $t('share.rotateKeyDialog.destroyOld', retired) }}
      </button>
    </div>

    <template #actions>
      <button class="btn btn-ghost" @click="close">
        {{ replacedBy ? $t('common.done') : $t('common.cancel') }}
      </button>
      <button v-if="!replacedBy" class="btn btn-destructive" :disabled="isBusy" @click="rotate">
        {{ $t('share.rotateKeyDialog.replaceMyKey') }}
      </button>
    </template>
  </DialogShell>
</template>

<style scoped src="./Styles/RotateKeyDialog.css"></style>
