<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import DialogShell from '../../../Shared/Ui/Dialog/DialogShell.vue'
import { nameHolder } from '../Domain/KeyName/nameHolder'
import FingerprintText from './FingerprintText.vue'
import KeyNameHint from './KeyNameHint.vue'
import type { SharingStore } from './SharingStore'
import { useKeyName } from './useKeyName'

const props = defineProps<{ store: SharingStore }>()
const label = ref('')
const fingerprint = ref('')
const isBusy = ref(false)
// An empty name is pointed out once it was typed into, not on opening.
const isNameTouched = ref(false)
const nameInput = ref<HTMLInputElement | null>(null)
const { problem, count, message } = useKeyName(label)
const isBlocked = computed(() => isBusy.value || problem.value !== null)
const contact = computed(() => nameHolder(props.store.trusted, label.value, null))

onMounted(async () => {
  nameInput.value?.focus()
  void props.store.refreshTrusted()
  const own = await props.store.ownKey()
  label.value = own.label
  fingerprint.value = own.fingerprint
  await nextTick()
  nameInput.value?.select()
})

async function handOut(send: (name: string) => Promise<void>): Promise<void> {
  if (isBusy.value) return
  isBusy.value = true
  try {
    await send(label.value)
  } finally {
    isBusy.value = false
  }
}

const close = (): void => {
  props.store.closeKeyDialog()
}
</script>

<template>
  <DialogShell
    size="medium"
    :title="$t('share.keyDialog.shareMyPublicKey')"
    :should-close-on-escape="false"
    @close="close"
  >
    <label>
      {{ $t('share.keyDialog.name') }}
      <input
        ref="nameInput"
        v-model="label"
        type="text"
        spellcheck="false"
        :placeholder="$t('share.keyDialog.eGAliceLaptop')"
        @input="isNameTouched = true"
        @keydown.enter="isNameTouched = true"
      />
    </label>
    <KeyNameHint :count="count" :message="isNameTouched || problem !== 'empty' ? message : ''" />
    <p v-if="contact" class="hint">{{ $t('keyName.alsoAContact', { name: contact.label }) }}</p>

    <i18n-t v-if="fingerprint" keypath="share.keyDialog.fingerprint" tag="p" class="fp">
      <template #fp
        ><code><FingerprintText :fingerprint="fingerprint" /></code
      ></template>
    </i18n-t>

    <template #actions>
      <button class="btn" :disabled="isBlocked" @click="handOut(store.copyKey)">
        {{ $t('common.copy') }}
      </button>
      <button
        class="btn"
        :disabled="isBlocked"
        :data-tip="$t('share.keyDialog.emailItTip')"
        @click="handOut(store.emailKey)"
      >
        {{ $t('keysPanel.email') }}
      </button>
      <button class="btn btn-primary" :disabled="isBlocked" @click="handOut(store.exportKey)">
        {{ $t('keysPanel.export') }}
      </button>
    </template>
  </DialogShell>
</template>

<style scoped src="./Styles/ShareKeyDialog.css"></style>
