<script setup lang="ts">
import { ref } from 'vue'
import { SnippetNameHint, TagChipRow } from '../../../Modules/Snippets/renderer'
import SnippetNameField from './SnippetNameField.vue'
import { useSettingsStore } from '../Settings/useSettingsStore'
import { useSnippetStore } from './useSnippetStore'

withDefaults(
  defineProps<{
    initialTags?: readonly string[]
    isEditing?: boolean
    isNameNeeded?: boolean
    isReadOnly?: boolean
  }>(),
  { initialTags: () => [], isEditing: false, isNameNeeded: false, isReadOnly: true }
)
const name = defineModel<string>('name', { default: '' })
const emit = defineEmits<{ editTags: []; editName: []; tagsChange: [tags: string[]] }>()

interface TagRow {
  readonly tags: string[]
  readonly tooDeep: string
  readonly onBlur: () => void
  readonly focus: () => void
  readonly newColors: () => Record<string, string>
}

interface TagValues {
  readonly tags: string[]
  readonly tagColors: Record<string, string>
}

const nameLabel = ref<HTMLElement | null>(null)
const tagField = ref<TagRow | null>(null)
const snippetStore = useSnippetStore()
const settings = useSettingsStore()

// A tag too deep to keep holds the save and takes the focus back.
function tagValues(): TagValues | null {
  const field = tagField.value
  if (!field) return null
  field.onBlur()
  if (field.tooDeep) {
    field.focus()
    return null
  }
  return { tags: [...field.tags], tagColors: field.newColors() }
}

defineExpose({
  tagValues,
  focusTags: (): void => {
    tagField.value?.focus()
  },
  focusName: (): void => {
    nameLabel.value?.querySelector('input')?.focus()
  }
})
</script>

<template>
  <header class="doc-head band head-band">
    <label
      ref="nameLabel"
      class="doc-name"
      data-tour="snippet-name"
      @mousedown="isReadOnly && emit('editName')"
    >
      <span class="visually-hidden">{{ $t('snippetEditorDialog.name') }}</span>
      <SnippetNameField
        v-model="name"
        :placeholder="
          isNameNeeded
            ? $t('snippetEditorDialog.aSnippetNeedsAName')
            : $t('snippetEditorDialog.snippetName')
        "
        :is-read-only="isReadOnly"
        :is-invalid="isNameNeeded"
      >
        <SnippetNameHint v-if="isEditing" :name="name" :locale="settings.activeLocale" />
      </SnippetNameField>
    </label>
    <TagChipRow
      ref="tagField"
      class="doc-tags"
      :initial="initialTags"
      :store="snippetStore"
      :is-read-only="isReadOnly"
      @request-edit="emit('editTags')"
      @change="emit('tagsChange', $event)"
    />
  </header>
</template>

<style scoped src="./Styles/SnippetEditor.css"></style>
<style scoped src="./Styles/SnippetDocument.css"></style>
