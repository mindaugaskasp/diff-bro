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
// An empty name is pointed out once it was typed into or stopped a hand-out, not on opening.
const isNameTouched = ref(false)
const isRefused = ref(false)
const nameInput = ref<HTMLInputElement | null>(null)
const { problem, count, message } = useKeyName(label)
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

function refuse(): void {
  isNameTouched.value = true
  isRefused.value = true
  nameInput.value?.focus()
}
function onInput(): void {
  isNameTouched.value = true
  isRefused.value = false
}

async function handOut(send: (name: string) => Promise<void>): Promise<void> {
  if (isBusy.value) return
  if (problem.value !== null) {
    refuse()
    return
  }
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
        :class="{ invalid: isRefused }"
        :aria-invalid="isRefused"
        aria-describedby="share-key-name-hint"
        :placeholder="$t('share.keyDialog.eGAliceLaptop')"
        @input="onInput"
        @keydown.enter="isNameTouched = true"
      />
    </label>
    <KeyNameHint
      hint-id="share-key-name-hint"
      :count="count"
      :message="isNameTouched || problem !== 'empty' ? message : ''"
      :is-invalid="isRefused"
    />
    <p v-if="contact" class="hint">{{ $t('keyName.alsoAContact', { name: contact.label }) }}</p>

    <i18n-t v-if="fingerprint" keypath="share.keyDialog.fingerprint" tag="p" class="fp">
      <template #fp
        ><code><FingerprintText :fingerprint="fingerprint" /></code
      ></template>
    </i18n-t>

    <template #actions>
      <button type="button" class="btn btn-ghost" @click="close">
        {{ $t('common.cancel') }}
      </button>
      <button
        class="btn"
        :disabled="isBusy"
        :data-tip="$t('share.keyDialog.emailItTip')"
        @click="handOut(store.emailKey)"
      >
        {{ $t('keysPanel.email') }}
      </button>
      <button class="btn" :disabled="isBusy" @click="handOut(store.copyKey)">
        {{ $t('common.copy') }}
      </button>
      <button class="btn btn-primary" :disabled="isBusy" @click="handOut(store.exportKey)">
        {{ $t('keysPanel.export') }}
      </button>
    </template>
  </DialogShell>
</template>

<style scoped src="./Styles/ShareKeyDialog.css"></style>
