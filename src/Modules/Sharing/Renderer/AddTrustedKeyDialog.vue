<script setup lang="ts">
import { onMounted, ref } from 'vue'
import DialogShell from '../../../Shared/Ui/Dialog/DialogShell.vue'
import { distinctKeyName } from '../Domain/KeyName/distinctKeyName'
import { nameHolder } from '../Domain/KeyName/nameHolder'
import { normalizeKeyName } from '../Domain/KeyName/normalizeKeyName'
import FingerprintText from './FingerprintText.vue'
import KeyNameHint from './KeyNameHint.vue'
import type { SharingStore } from './SharingStore'
import { useKeyName } from './useKeyName'
import { vFocus } from '../../../Shared/Ui/Focus/vFocus'

const props = defineProps<{ store: SharingStore }>()
const label = ref(props.store.pendingKey?.label ?? '')
const renamedFrom = ref('')
const renamedTo = ref('')
const fingerprint = (): string | null => props.store.pendingKey?.fingerprint ?? null
const { problem, count, message } = useKeyName(label, {
  trustedKeys: () => props.store.trusted,
  fingerprint
})

// A name another key already wears is offered under one that is free.
onMounted(async () => {
  await props.store.refreshTrusted()
  const offered = normalizeKeyName(label.value)
  if (offered === '' || !nameHolder(props.store.trusted, offered, fingerprint())) return
  renamedFrom.value = offered
  label.value = distinctKeyName(offered, props.store.trusted, fingerprint())
  renamedTo.value = label.value
})
const isAdding = ref(false)

async function add(): Promise<void> {
  if (isAdding.value) return
  isAdding.value = true
  await props.store.confirmKey(label.value)
}
function chooseFileInstead(): void {
  props.store.cancelKey()
  void props.store.addKey(true)
}
</script>

<template>
  <DialogShell
    size="small"
    :title="$t('share.addTrustedKeyDialog.addTrustedKey')"
    :should-close-on-escape="false"
    @close="store.cancelKey()"
  >
    <form class="dialog-form" @submit.prevent="add">
      <i18n-t keypath="share.addTrustedKeyDialog.intro" tag="p" class="dialog-note">
        <template #whose>
          <strong>{{ $t('share.addTrustedKeyDialog.someoneElses') }}</strong>
        </template>
        <template #fp
          ><code><FingerprintText :fingerprint="fingerprint() ?? ''" /></code
        ></template>
      </i18n-t>
      <i18n-t
        v-if="store.pendingKey?.vouchedBy"
        keypath="share.addTrustedKeyDialog.vouch"
        tag="p"
        class="dialog-note vouch"
      >
        <template #who
          ><strong>{{ store.pendingKey?.vouchedBy }}</strong></template
        >
      </i18n-t>
      <p v-if="store.pendingKey?.source === 'clipboard'" class="dialog-note clip-source">
        {{ $t('share.addTrustedKeyDialog.fromYourClipboard') }}
        <button type="button" class="btn btn-sm" @click="chooseFileInstead">
          {{ $t('share.addTrustedKeyDialog.chooseAFileInstead') }}
        </button>
      </p>
      <label>
        {{ $t('share.addTrustedKeyDialog.name') }}
        <input
          v-model="label"
          v-focus
          type="text"
          spellcheck="false"
          :aria-invalid="problem !== null"
          aria-describedby="trusted-key-name-hint"
          :placeholder="$t('share.addTrustedKeyDialog.eGAliceLaptop')"
        />
      </label>
      <p v-if="renamedFrom" class="dialog-note">
        {{ $t('keyName.renamedOnImport', { name: renamedFrom, suggested: renamedTo }) }}
      </p>
      <KeyNameHint hint-id="trusted-key-name-hint" :count="count" :message="message" />
      <div class="dialog-actions">
        <button type="button" class="btn btn-ghost" @click="store.cancelKey()">
          {{ $t('common.cancel') }}
        </button>
        <button type="submit" class="btn btn-primary" :disabled="problem !== null || isAdding">
          {{ isAdding ? $t('addTrustedKeyDialog.adding') : $t('addTrustedKeyDialog.add') }}
        </button>
      </div>
    </form>
  </DialogShell>
</template>

<style scoped src="./Styles/AddTrustedKeyDialog.css"></style>
