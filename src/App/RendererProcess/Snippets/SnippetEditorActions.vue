<script setup lang="ts">
import { computed, reactive, toRef } from 'vue'
import { SnippetFormatControl, isFormattableLanguage } from '../../../Modules/TextTools/renderer'
import ActionMenu from '../../../Shared/Ui/Menu/ActionMenu.vue'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import { t } from '../../../Shared/Ui/Locale/t'
import { useCopyFeedback } from '../../../Shared/Ui/Control/useCopyFeedback'
import { useClaudeStore } from '../Claude/useClaudeStore'
import { useSnippetDocMenu } from './useSnippetDocMenu'
import { useSnippetFormat } from './useSnippetFormat'
import { useSnippetStore } from './useSnippetStore'
import { useTabsStore } from '../Tabs/useTabsStore'

// The same buttons viewing and editing, so none moves under the pointer.
const props = withDefaults(
  defineProps<{
    isEditing: boolean
    name?: string
    content?: string
    language: string
    hasContent: boolean
    canSave: boolean
    // A secret snippet adds a reveal toggle; isMasked is its current state.
    isSecret?: boolean
    isMasked?: boolean
    snippetId?: string | null
    canCompare?: boolean
    canRepair?: boolean
  }>(),
  {
    name: '',
    content: '',
    isSecret: false,
    isMasked: false,
    snippetId: null,
    canCompare: false,
    canRepair: false
  }
)
const emit = defineEmits<{
  compare: []
  copy: []
  capture: []
  reveal: []
  save: []
  history: []
  saveAsFile: []
  repair: []
  replaceContent: [text: string]
}>()

// Under review, the proposal bar's Accept is the save (#121).
const claude = useClaudeStore()
const tabs = useTabsStore()
const isProposed = computed(
  () => tabs.activeId !== null && Boolean(claude.reviewing[tabs.activeId])
)

const { copied, flash } = useCopyFeedback()
const isTextCopied = computed(() => copied.value === 'text')
const menuOf = reactive({
  name: toRef(props, 'name'),
  content: toRef(props, 'content'),
  language: toRef(props, 'language'),
  snippetId: toRef(props, 'snippetId'),
  ['secret']: toRef(props, 'isSecret'),
  hasContent: toRef(props, 'hasContent'),
  canRepair: toRef(props, 'canRepair')
})
const { items: menuRows, onAction: onMenuAction } = useSnippetDocMenu(menuOf, (event) => {
  if (event === 'repair') emit('repair')
  else if (event === 'history') emit('history')
  else emit('saveAsFile')
})
const store = useSnippetStore()
const hasHistory = computed(
  () => (store.entries.find((entry) => entry.id === props.snippetId)?.history.length ?? 0) > 0
)
// A picture of a diagram IS the diagram; a picture of text is a worse copy.
const isMermaid = computed(() => props.language === 'mermaid')
const copyTip = computed(() =>
  isTextCopied.value ? t('common.copied') : t('snippetEditorActions.copyTheContents')
)

const formatControl = useSnippetFormat({
  content: toRef(props, 'content'),
  language: toRef(props, 'language'),
  apply: (text) => {
    emit('replaceContent', text)
  }
})
const canFormat = computed(() => formatControl.canFormat.value && !props.isMasked)
const isFormattable = computed(() => isFormattableLanguage(props.language))

// The parent owns the clipboard write and flashes only once it succeeded.
defineExpose({
  flash: (): void => {
    flash('text')
  }
})
</script>

<template>
  <SnippetFormatControl
    v-if="isFormattable"
    v-model:type="formatControl.type.value"
    :is-disabled="!canFormat"
    @format="formatControl.format"
  />
  <!-- Buttons that only some snippets have sit leftmost: the row is right-aligned. -->
  <button
    v-if="isSecret"
    class="btn btn-sm btn-square"
    :aria-label="isMasked ? $t('snippetEditorActions.show') : $t('snippetEditorActions.hide')"
    :data-tip="
      isMasked
        ? $t('snippetEditorActions.showTheContents')
        : $t('snippetEditorActions.hideTheContentsAgain')
    "
    @click="emit('reveal')"
  >
    <AppIcon :name="isMasked ? 'eye' : 'eye-off'" />
  </button>
  <!-- Never for a secret: the store refuses it too. -->
  <button
    v-if="!isSecret && isMermaid"
    class="btn btn-sm btn-square"
    :disabled="isEditing"
    :aria-label="$t('snippetEditorActions.capture')"
    :data-tip="$t('snippetEditorActions.aPictureOfThisSnippet')"
    @click="emit('capture')"
  >
    <AppIcon name="image" />
  </button>
  <button
    type="button"
    class="btn btn-sm btn-square"
    data-tour="snippet-compare"
    :disabled="!canCompare"
    :aria-label="$t('snippetDocument.compareWith')"
    :data-tip="$t('snippetDocument.compareWith')"
    @click="emit('compare')"
  >
    <AppIcon name="compare" />
  </button>
  <!-- aria-label is the STABLE name: only the glyph swaps for the flash. -->
  <button
    class="btn btn-sm btn-square"
    :class="{ copied: isTextCopied }"
    data-tour="snippet-copy"
    :disabled="!hasContent"
    :data-tip="copyTip"
    :aria-label="$t('common.copy')"
    @click="emit('copy')"
  >
    <AppIcon :name="isTextCopied ? 'check' : 'copy'" />
  </button>
  <ActionMenu
    :data-tour="isMermaid ? 'snippet-repair' : undefined"
    :label="$t('snippetEditorActions.moreActions')"
    :items="menuRows"
    trigger-class="btn btn-icon"
    @pick="onMenuAction"
  />
  <button
    class="btn btn-sm btn-square"
    :disabled="!hasHistory"
    :aria-label="$t('snippetEditorActions.history')"
    :data-tip="$t('snippetEditorActions.historyTip')"
    @click="emit('history')"
  >
    <AppIcon name="clock" />
  </button>
  <button
    v-if="!isProposed"
    class="btn btn-sm btn-primary"
    data-tour="snippet-save"
    :disabled="!canSave"
    :aria-label="$t('common.save')"
    @click="emit('save')"
  >
    {{ $t('common.save') }}
  </button>
</template>

<style scoped src="./Styles/SnippetEditorActions.css"></style>
