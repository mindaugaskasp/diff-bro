<script setup lang="ts">
import { toRef } from 'vue'
import { useHighlightedInput } from '../../../../Shared/Ui/Highlight/useHighlightedInput'

const props = withDefaults(
  defineProps<{ language: string; placeholder?: string; label: string }>(),
  { placeholder: '' }
)
const text = defineModel<string>({ required: true })
const {
  textareaEl,
  overlayEl,
  lines,
  isPlain,
  isPastCap,
  onScroll,
  onCompositionStart,
  onCompositionEnd
} = useHighlightedInput({ text, language: toRef(props, 'language') })

// Function refs: a string ref to a binding the script never reads is one the
// type checker calls unused.
const bindTextarea = (element: unknown): void => {
  textareaEl.value = element instanceof HTMLTextAreaElement ? element : null
}
const bindOverlay = (element: unknown): void => {
  overlayEl.value = element instanceof HTMLElement ? element : null
}
</script>

<template>
  <div class="hl-field">
    <!-- prettier-ignore — whitespace between these tags renders and shifts every line. -->
    <pre :ref="bindOverlay" class="hl-layer" aria-hidden="true"><div
      v-for="(spans, i) in lines"
      :key="i"
    ><span
      v-for="(span, j) in spans"
      :key="j"
      :class="span.role && `syn-${span.role}`"
    >{{ span.text }}</span></div></pre>
    <textarea
      :ref="bindTextarea"
      v-model="text"
      class="hl-text"
      :class="{ plain: isPlain, long: isPastCap }"
      :placeholder="placeholder"
      :aria-label="label"
      spellcheck="false"
      @scroll="onScroll"
      @compositionstart="onCompositionStart"
      @compositionend="onCompositionEnd"
    ></textarea>
  </div>
</template>

<style scoped src="./Styles/HighlightedTextarea.css"></style>
