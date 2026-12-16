<script setup lang="ts">
import { ref } from 'vue'
import { vFocus } from '../../../Shared/Ui/Focus/vFocus'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import FingerprintText from './FingerprintText.vue'
import type { Recipient } from './Recipient'

const props = withDefaults(defineProps<{ entry: Recipient; isJustAdded?: boolean }>(), {
  isJustAdded: false
})
const emit = defineEmits<{
  rename: [label: string]
  email: [address: string]
  remove: []
  editing: [isEditing: boolean]
}>()

const editing = ref<'label' | 'email' | null>(null)
const draft = ref('')

function start(field: 'label' | 'email'): void {
  editing.value = field
  draft.value = (field === 'label' ? props.entry.label : props.entry.email) ?? ''
  emit('editing', true)
}
function commit(): void {
  const field = editing.value
  if (!field) return
  editing.value = null
  emit('editing', false)
  if (field === 'label') emit('rename', draft.value.trim())
  else emit('email', draft.value.trim())
}
function cancel(): void {
  editing.value = null
  emit('editing', false)
}
</script>

<template>
  <li class="key" :class="{ added: isJustAdded }">
    <div class="key-body">
      <input
        v-if="editing === 'label'"
        v-model="draft"
        v-focus
        class="inline-edit"
        type="text"
        spellcheck="false"
        :aria-label="$t('share.trustedKeyRow.nameForThisKey')"
        @keyup.enter="commit"
        @keyup.escape="cancel"
        @blur="commit"
      />
      <button v-else type="button" class="label" @click="start('label')">
        {{ entry.label }}
      </button>

      <FingerprintText class="fp" :fingerprint="entry.fingerprint" />

      <input
        v-if="editing === 'email'"
        v-model="draft"
        v-focus
        class="inline-edit"
        type="text"
        inputmode="email"
        spellcheck="false"
        :placeholder="$t('share.trustedKeyRow.nameExampleCom')"
        :aria-label="$t('share.trustedKeyRow.emailAddressForThisKey')"
        @keyup.enter="commit"
        @keyup.escape="cancel"
        @blur="commit"
      />
      <button
        v-else
        type="button"
        class="mail"
        :class="{ set: !!entry.email }"
        @click="start('email')"
      >
        <AppIcon name="mail" />
        <span>{{ entry.email || $t('trustedKeyRow.addEmail') }}</span>
      </button>
    </div>

    <span v-if="isJustAdded" class="added-badge">{{ $t('share.trustedKeyRow.added') }}</span>
    <span class="key-acts">
      <button
        class="icon"
        :data-tip="$t('share.trustedKeyRow.renameThisKey')"
        :aria-label="$t('share.trustedKeyRow.rename')"
        @click="start('label')"
      >
        <AppIcon name="edit" />
      </button>
      <button
        class="icon delete"
        :data-tip="$t('share.trustedKeyRow.stopTrustingThisKey')"
        :aria-label="$t('common.remove')"
        @click="emit('remove')"
      >
        <AppIcon name="x" />
      </button>
    </span>
  </li>
</template>

<style scoped src="./Styles/TrustedKeyRow.css"></style>
