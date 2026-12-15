<script setup lang="ts">
import { watch } from 'vue'
import type { Tokenizer } from '../Tokenizer'
import { useHighlightedCode } from '../useHighlightedCode'

// Code in its colours. Every run is drawn as text: no markup is made and
// none is adopted.
const props = withDefaults(
  defineProps<{ code: string; tokenizer: Tokenizer; language?: string }>(),
  {
    language: ''
  }
)
// For a reader that looks once: the stage a picture is taken of.
const emit = defineEmits<{ settled: [] }>()
const { lines, isSettled } = useHighlightedCode(
  () => props.code,
  () => props.language,
  props.tokenizer
)
watch(
  isSettled,
  (isDone) => {
    if (isDone) emit('settled')
  },
  { immediate: true }
)
</script>

<template>
  <code class="syn">
    <span v-for="(spans, row) in lines" :key="row" class="syn-line">
      <span
        v-for="(span, place) in spans"
        :key="place"
        :class="span.role === '' ? undefined : `syn-${span.role}`"
        >{{ span.text }}</span
      >
    </span>
  </code>
</template>

<style scoped src="../Styles/SnippetCode.css"></style>
