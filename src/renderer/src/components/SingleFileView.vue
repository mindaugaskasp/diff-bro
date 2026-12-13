<script setup>
import { ref, watch } from 'vue'
import { useMonacoInput } from '../../../App/Renderer/useMonacoInput'
import { shapeCheck } from '../../../Shared/Ui/shapeCheck'

const props = defineProps({
  comparable: { type: Object, required: true, validator: shapeCheck('text', 'language') }
})

const container = ref(null)
const content = ref(props.comparable.text)
const language = ref(props.comparable.language)
watch(
  () => props.comparable,
  (c) => {
    content.value = c.text
    language.value = c.language
  }
)

useMonacoInput({ container, content, language, readOnly: ref(true) })
</script>

<template>
  <div ref="container" class="single-file" data-testid="single-file-view"></div>
</template>

<style scoped src="./styles/SingleFileView.css"></style>
