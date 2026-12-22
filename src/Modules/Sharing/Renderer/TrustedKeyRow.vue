<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import { presentOf } from '../../../Shared/Kernel/presentOf'
import { vFocus } from '../../../Shared/Ui/Focus/vFocus'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import RowMenu from '../../../Shared/Ui/Menu/RowMenu.vue'
import { rowMenuAnchor } from '../../../Shared/Ui/Menu/rowMenuAnchor'
import FingerprintText from './FingerprintText.vue'
import KeyIdenticon from './KeyIdenticon.vue'
import { keyMenuEntries } from './keyMenuEntries'
import type { Recipient } from './Recipient'

const props = withDefaults(defineProps<{ entry: Recipient; isJustAdded?: boolean }>(), {
  isJustAdded: false
})
const emit = defineEmits<{
  rename: [label: string]
  email: [address: string]
  remove: []
  copy: []
  editing: [isEditing: boolean]
}>()

const editing = ref<'label' | 'email' | null>(null)
const draft = ref('')
const row = useTemplateRef<HTMLElement>('row')
const menu = ref<{ x: number; y: number } | null>(null)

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

// Open, the menu counts as an edit: a dialog around the row leaves it Escape.
function openMenu(pressed: MouseEvent): void {
  menu.value = rowMenuAnchor(pressed, presentOf(row.value, 'the key row'))
  emit('editing', true)
}
function closeMenu(): void {
  menu.value = null
  emit('editing', false)
}
function pick(action: string): void {
  if (action === 'remove') emit('remove')
  else if (action === 'copy') emit('copy')
  else start(action === 'email' ? 'email' : 'label')
}
</script>

<template>
  <li ref="row" class="key" :class="{ added: isJustAdded }" @contextmenu.prevent="openMenu">
    <KeyIdenticon class="key-mark" :fingerprint="entry.fingerprint" />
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
    <Teleport to="body">
      <RowMenu
        v-if="menu"
        :label="$t('rowMenu.label')"
        :anchor="menu"
        :entries="keyMenuEntries()"
        @pick="pick"
        @close="closeMenu"
      />
    </Teleport>
  </li>
</template>

<style scoped src="./Styles/TrustedKeyRow.css"></style>
