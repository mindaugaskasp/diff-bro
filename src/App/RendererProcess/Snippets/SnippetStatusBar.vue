<script setup lang="ts">
import { computed } from 'vue'
import { contentStats, zoomLabel } from '../../../Modules/Comparison/renderer'
import { LanguageSelect, TemplateTagsPopover, fillVars } from '../../../Modules/Snippets/renderer'
import SegmentedControl from '../../../Shared/Ui/Control/SegmentedControl.vue'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import { useI18n } from 'vue-i18n'
import { MOD } from '../../../Shared/Ui/Keyboard/mod'
import { useSettingsStore } from '../Settings/useSettingsStore'
import { useUiStore } from '../Window/useUiStore'

const props = withDefaults(
  defineProps<{
    content?: string
    language?: string
    cursor?: { readonly line: number; readonly column: number } | null
    chosenLanguage?: string
    hasPreview?: boolean
    isEditing?: boolean
    openedFrom?: string
  }>(),
  {
    content: '',
    language: 'plaintext',
    cursor: null,
    chosenLanguage: 'auto',
    hasPreview: false,
    isEditing: false,
    openedFrom: ''
  }
)
defineEmits<{ 'update:chosenLanguage': [language: string] }>()
const isPlain = defineModel<boolean>('isPlain', { default: false })

const shell = useUiStore()
const settings = useSettingsStore()
const stats = computed(() => contentStats(props.content))
const fills = computed(() => fillVars(props.language, props.content))
const { t } = useI18n()
const views = computed(() => [
  { id: 'rendered' as const, label: t('snippetEditorDialog.rendered') },
  { id: 'plain' as const, label: t('snippetEditorDialog.plain') }
])
const layouts = computed(() => [
  { id: 'page' as const, label: t('snippetEditorDialog.page') },
  { id: 'column' as const, label: t('snippetEditorDialog.column') }
])
const layout = computed({
  get: () => settings.documentLayout,
  set: (picked: 'page' | 'column'): void => {
    settings.setDocumentLayout(picked)
  }
})
const view = computed({
  get: () => (isPlain.value ? 'plain' : 'rendered'),
  set: (picked: 'rendered' | 'plain'): void => {
    isPlain.value = picked === 'plain'
  }
})
</script>

<template>
  <div class="editor-status">
    <span class="es-side">
      <span v-if="openedFrom" class="es-opened" :data-tip="openedFrom">
        {{ $t('openWith.openedFrom', { folder: openedFrom }) }} ·
      </span>
      <span v-if="isEditing && cursor">{{ $t('statusBar.position', cursor) }} ·</span>
      <span class="es-counts">
        {{ $t('statusBar.lines', stats.lines) }} ·
        {{ $t('statusBar.characters', stats.characters) }}
        <template v-if="fills.length">·</template>
      </span>
      <TemplateTagsPopover v-if="fills.length" :fills="fills" :locale="settings.activeLocale" />
    </span>
    <span class="es-side">
      <span
        v-if="hasPreview"
        class="es-view"
        role="group"
        :aria-label="$t('snippetEditorDialog.viewMode')"
      >
        <SegmentedControl v-model:picked="view" :options="views" is-compact />
      </span>
      <span
        v-if="hasPreview && !isPlain"
        class="es-view es-layout"
        role="group"
        :aria-label="$t('snippetEditorDialog.layout')"
      >
        <SegmentedControl v-model:picked="layout" :options="layouts" is-compact />
      </span>
      <button
        class="es-btn hit-xs"
        :aria-label="$t('editorText.zoomOut')"
        @click="shell.zoomDiff(-1)"
      >
        <AppIcon name="minus" />
      </button>
      <button
        class="es-btn es-level hit-xs"
        :aria-label="$t('statusBar.resetZoom', { mod: MOD })"
        :data-tip="$t('statusBar.resetZoom', { mod: MOD })"
        @click="shell.zoomDiff(0)"
      >
        {{ zoomLabel(shell.diffZoom) }}
      </button>
      <button
        class="es-btn hit-xs"
        :aria-label="$t('editorText.zoomIn')"
        @click="shell.zoomDiff(1)"
      >
        <AppIcon name="plus" />
      </button>
      <LanguageSelect
        class="es-lang"
        :model-value="chosenLanguage"
        :resolved="language"
        :label="$t('snippetEditorDialog.syntax')"
        @update:model-value="$emit('update:chosenLanguage', $event)"
      />
      <span>· {{ $t('statusBar.encoding') }}</span>
    </span>
  </div>
</template>

<style scoped src="./Styles/SnippetStatusBar.css"></style>
