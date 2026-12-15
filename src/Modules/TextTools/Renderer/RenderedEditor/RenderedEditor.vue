<script setup lang="ts">
// The rendered snippet view with a caret in it, drawn through JiraRendered.
import { type ComponentPublicInstance, computed, ref, toRef } from 'vue'
import JiraRendered from '../Markup/JiraRendered.vue'
import { useContentEditable } from './useContentEditable'

const props = withDefaults(defineProps<{ dialect?: 'markdown' | 'jira' }>(), {
  dialect: 'markdown'
})
const content = defineModel<string>('content', { default: '' })

const rendered = ref<ComponentPublicInstance | null>(null)
// JiraRendered's root is the element the caret lives in, so attributes fall
// through and domToBlocks reads exactly what was drawn.
const root = computed(() => {
  const element: unknown = rendered.value?.$el
  return element instanceof HTMLElement ? element : null
})

const { blocks, version, onInput, onPaste, onKeydown, onToggleTask, applyFormat } =
  useContentEditable({ root, content, dialect: toRef(props, 'dialect') })

// Attributes and listeners for JiraRendered's root, which declares none of them.
const editing = {
  contenteditable: 'true',
  spellcheck: 'false',
  role: 'textbox',
  'aria-multiline': 'true',
  onInput,
  onPaste,
  onKeydown,
  onChange: onToggleTask
}

defineExpose({
  applyFormat,
  focus: (): void => {
    root.value?.focus()
  }
})
</script>

<template>
  <JiraRendered
    ref="rendered"
    :key="version"
    class="rendered-editor"
    :blocks="blocks"
    is-tickable
    v-bind="editing"
    :aria-label="$t('snippetEditorDialog.renderedEditor')"
  />
</template>

<style scoped src="./Styles/RenderedEditor.css"></style>
