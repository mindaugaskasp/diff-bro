<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { isHintClear } from '../../../../Shared/Kernel/isHintClear'
import { expandTemplates } from '../../Domain/Template/expandTemplates'
import { hasTemplate } from '../../Domain/Template/hasTemplate'

const props = withDefaults(defineProps<{ name?: string; locale: string }>(), { name: '' })

const INSET = 8
const GAP = 16

const hasPreview = computed(() => hasTemplate(props.name))
const resolved = computed(() => expandTemplates(props.name, { locale: props.locale }))
const hintEl = ref<HTMLElement | null>(null)
const isClear = ref(true)

async function measure(): Promise<void> {
  await nextTick()
  const hint = hintEl.value
  const field = hint?.parentElement
  const typed = field?.querySelector('.ghost-typed')
  if (!hint || !field || !(typed instanceof HTMLElement)) return
  isClear.value = isHintClear({
    typedWidth: typed.offsetWidth,
    hintWidth: hint.offsetWidth,
    fieldWidth: field.clientWidth,
    inset: INSET,
    gap: GAP
  })
}
watch(() => props.name, measure, { immediate: true })
</script>

<template>
  <span v-if="hasPreview" ref="hintEl" class="name-templates" :class="{ clipped: !isClear }">
    <span class="preview">{{ $t('snippetTemplates.savesAs') }} {{ resolved }}</span>
  </span>
</template>

<style scoped src="./Styles/SnippetNameHint.css"></style>
