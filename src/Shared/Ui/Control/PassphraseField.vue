<script setup lang="ts">
import { ref, useId } from 'vue'
import { vFocus } from '../Focus/vFocus'
import AppIcon from '../Icons/AppIcon.vue'
import { useRevealToggle } from './useRevealToggle'

const passphrase = defineModel<string>({ required: true })
const isRevealed = defineModel<boolean>('isRevealed', { default: false })
withDefaults(
  defineProps<{
    label: string
    issue?: string
    hasIssueLine?: boolean
    isEyeless?: boolean
    shouldFocus?: boolean
  }>(),
  { issue: '', hasIssueLine: false, isEyeless: false, shouldFocus: false }
)

const fieldId = useId()
const issueId = useId()
const field = ref<HTMLInputElement | null>(null)
const toggleReveal = useRevealToggle(field, () => {
  isRevealed.value = !isRevealed.value
})
</script>

<template>
  <div class="passphrase-field">
    <!-- Beside the box, not around it: a label that wraps the eye takes its name too. -->
    <label :for="fieldId">{{ label }}</label>
    <span class="box" :class="{ 'has-eye': !isEyeless }">
      <input
        :id="fieldId"
        ref="field"
        v-model="passphrase"
        v-focus="shouldFocus"
        :type="isRevealed ? 'text' : 'password'"
        autocomplete="off"
        spellcheck="false"
        :aria-invalid="issue !== ''"
        :aria-describedby="issue ? issueId : undefined"
      />
      <button
        v-if="!isEyeless"
        type="button"
        class="eye"
        :aria-label="isRevealed ? $t('passphraseField.hide') : $t('passphraseField.show')"
        :aria-pressed="isRevealed"
        @mousedown.prevent
        @click="toggleReveal"
      >
        <AppIcon :name="isRevealed ? 'eye-off' : 'eye'" />
      </button>
    </span>
    <p v-if="hasIssueLine || issue" :id="issueId" class="issue" role="alert">{{ issue }}</p>
  </div>
</template>

<style scoped src="./Styles/PassphraseField.css"></style>
