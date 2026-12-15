<script setup lang="ts">
import AppIcon from '../Icons/AppIcon.vue'
import { t } from '../Locale/t'

interface FormatButton {
  readonly id: string
  readonly labelKey: string
  readonly syntax: string
  readonly icon?: string
  readonly text?: string
}

// The rich-markup languages' toolbar: each button emits its action's id.
withDefaults(defineProps<{ actions: readonly FormatButton[]; isDisabled?: boolean }>(), {
  isDisabled: false
})
defineEmits<{ action: [id: string] }>()

// The syntax is the language's own grammar and is never translated.
const tipOf = (button: FormatButton): string =>
  t('formatToolbar.tip', { label: t(button.labelKey), syntax: button.syntax })
</script>

<template>
  <div class="format-toolbar band" role="toolbar" :aria-label="$t('formatToolbar.label')">
    <button
      v-for="button in actions"
      :key="button.id"
      type="button"
      class="fmt-btn"
      :class="{ 'fmt-btn-text': button.text }"
      :data-tip="tipOf(button)"
      :aria-label="tipOf(button)"
      :disabled="isDisabled"
      @mousedown.prevent
      @click="$emit('action', button.id)"
    >
      <AppIcon v-if="button.icon" :name="button.icon" />
      <span v-else>{{ button.text }}</span>
    </button>
  </div>
</template>

<style scoped src="./Styles/FormatToolbar.css"></style>
