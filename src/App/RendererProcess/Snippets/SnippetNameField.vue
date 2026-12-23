<script setup lang="ts">
import { toRef } from 'vue'
import { useSnippetNameComplete } from './useSnippetNameComplete'

// The wrapper carries the visible box and the input is bare: an input with its
// own background paints over the ghost behind it.
const props = withDefaults(
  defineProps<{
    placeholder?: string
    isReadOnly?: boolean
    isInvalid?: boolean
    // A selector hook for the surface; styling belongs to this component.
    inputClass?: string
    label?: string
  }>(),
  { placeholder: '', isReadOnly: false, isInvalid: false, inputClass: '', label: '' }
)
const name = defineModel<string>({ required: true })
defineSlots<{ default?: () => unknown }>()

const { inputEl, overlayEl, ghost, onKeydown, onScroll } = useSnippetNameComplete(
  name,
  toRef(props, 'isReadOnly')
)
function keepInput(element: unknown): void {
  inputEl.value = element instanceof HTMLInputElement ? element : null
}
function keepOverlay(element: unknown): void {
  overlayEl.value = element instanceof HTMLElement ? element : null
}
</script>

<template>
  <div class="ghost-field field-shell" :class="{ ro: isReadOnly, invalid: isInvalid }">
    <!-- prettier-ignore — whitespace between these tags RENDERS, shifting the
         ghost off the caret. e2e asserts the overlay reads exactly typed+ghost. -->
    <span :ref="keepOverlay" class="ghost-layer" aria-hidden="true"
      ><span class="ghost-typed">{{ name }}</span
      ><span class="ghost-rest name-ghost">{{ ghost }}</span></span
    >
    <input
      :ref="keepInput"
      v-model="name"
      class="field-bare"
      :class="inputClass"
      type="text"
      autocomplete="off"
      spellcheck="false"
      :placeholder="placeholder"
      :aria-label="label || undefined"
      :readonly="isReadOnly"
      @keydown="onKeydown"
      @scroll="onScroll"
    />
    <slot />
  </div>
</template>

<style scoped src="./Styles/SnippetNameField.css"></style>
