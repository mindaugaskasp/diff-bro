<script setup lang="ts">
import { ref, useTemplateRef, watch } from 'vue'
import { useMonacoInput } from '../Editor/useMonacoInput'

const props = defineProps<{ comparable: { readonly text: string; readonly language: string } }>()

const container = useTemplateRef<HTMLElement>('container')
const content = ref(props.comparable.text)
const language = ref(props.comparable.language)
watch(
  () => props.comparable,
  (shown) => {
    content.value = shown.text
    language.value = shown.language
  }
)

useMonacoInput({ container, content, language, readOnly: ref(true) })
</script>

<template>
  <div ref="container" class="single-file" data-testid="single-file-view"></div>
</template>

<style scoped src="./Styles/SingleFileView.css"></style>
