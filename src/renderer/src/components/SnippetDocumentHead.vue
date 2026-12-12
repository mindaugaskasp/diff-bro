<script setup>
import { ref } from 'vue'
import SnippetNameField from './SnippetNameField.vue'
import SnippetNameHint from './SnippetNameHint.vue'
import { TagChipRow } from '../../../Modules/Snippets/renderer'
import { useSnippetStore } from '../../../App/Renderer/useSnippetStore'

defineProps({
  initialTags: { type: Array, default: () => [] },
  editMode: { type: Boolean, default: false },
  needsName: { type: Boolean, default: false },
  readOnly: { type: Boolean, default: true }
})
const name = defineModel('name', { type: String, default: '' })
const emit = defineEmits(['editTags', 'editName', 'tagsChange'])
const nameLabel = ref(null)

const tagField = ref(null)
defineExpose({
  tagValues() {
    const field = tagField.value
    field.onBlur()
    if (field.tooDeep) {
      field.focus()
      return null
    }
    return { tags: [...field.tags], tagColors: field.newColors() }
  },
  focusTags: () => tagField.value?.focus(),
  focusName: () => nameLabel.value?.querySelector('input')?.focus()
})
const snippetStore = useSnippetStore()
</script>

<template>
  <header class="doc-head band head-band">
    <label
      ref="nameLabel"
      class="doc-name"
      data-tour="snippet-name"
      @mousedown="readOnly && emit('editName')"
    >
      <span class="visually-hidden">{{ $t('snippetEditorDialog.name') }}</span>
      <SnippetNameField
        v-model="name"
        :placeholder="
          needsName
            ? $t('snippetEditorDialog.aSnippetNeedsAName')
            : $t('snippetEditorDialog.snippetName')
        "
        :store="snippetStore"
        :is-read-only="readOnly"
        :invalid="needsName"
      >
        <SnippetNameHint v-if="editMode" :name="name" />
      </SnippetNameField>
    </label>
    <TagChipRow
      ref="tagField"
      class="doc-tags"
      :initial="initialTags"
      :store="snippetStore"
      :is-read-only="readOnly"
      @request-edit="emit('editTags')"
      @change="emit('tagsChange', $event)"
    />
  </header>
</template>

<style scoped src="./styles/SnippetEditor.css"></style>
<style scoped src="./styles/SnippetDocument.css"></style>
