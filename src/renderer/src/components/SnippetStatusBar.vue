<script setup>
import { computed } from 'vue'
import { MOD } from '../../../Shared/Ui/mod'
import { useUiStore } from '../../../App/Renderer/useUiStore'
import { contentStats, zoomLabel } from '../../../Modules/Comparison/renderer'
import { fillVars } from '../../../Modules/Snippets/renderer'
import AppIcon from '../../../Shared/Ui/AppIcon.vue'
import TemplateTagsPopover from './TemplateTagsPopover.vue'
import { LanguageSelect } from '../../../Modules/Snippets/renderer'

const props = defineProps({
  content: { type: String, default: '' },
  language: { type: String, default: 'plaintext' },
  /** @type {import('vue').PropType<{line: number, column: number}|null>} */
  cursor: { type: Object, default: null },
  chosenLanguage: { type: String, default: 'auto' },
  hasPreview: { type: Boolean, default: false },
  editing: { type: Boolean, default: false },
  openedFrom: { type: String, default: '' }
})
defineEmits(['update:chosenLanguage'])
const plain = defineModel('plain', { type: Boolean, default: false })

const ui = useUiStore()
const stats = computed(() => contentStats(props.content))
const fills = computed(() => fillVars(props.language, props.content))
</script>

<template>
  <div class="editor-status">
    <span class="es-side">
      <span v-if="openedFrom" class="es-opened" :data-tip="openedFrom">
        {{ $t('openWith.openedFrom', { folder: openedFrom }) }} ·
      </span>
      <span v-if="editing && cursor">{{ $t('statusBar.position', cursor) }} ·</span>
      <span class="es-counts">
        {{ $t('statusBar.lines', stats.lines) }} ·
        {{ $t('statusBar.characters', stats.characters) }}
        <template v-if="fills.length">·</template>
      </span>
      <TemplateTagsPopover v-if="fills.length" :fills="fills" />
    </span>
    <span class="es-side">
      <span
        v-if="hasPreview"
        class="es-view"
        role="group"
        :aria-label="$t('snippetEditorDialog.viewMode')"
      >
        <button
          class="es-btn"
          :class="{ on: !plain }"
          :aria-pressed="!plain"
          @click="plain = false"
        >
          {{ $t('snippetEditorDialog.rendered') }}
        </button>
        <span aria-hidden="true">/</span>
        <button class="es-btn" :class="{ on: plain }" :aria-pressed="plain" @click="plain = true">
          {{ $t('snippetEditorDialog.plain') }}
        </button>
      </span>
      <button class="es-btn" :aria-label="$t('editorText.zoomOut')" @click="ui.zoomDiff(-1)">
        <AppIcon name="minus" />
      </button>
      <button
        class="es-btn es-level"
        :aria-label="$t('statusBar.resetZoom', { mod: MOD })"
        :data-tip="$t('statusBar.resetZoom', { mod: MOD })"
        @click="ui.zoomDiff(0)"
      >
        {{ zoomLabel(ui.diffZoom) }}
      </button>
      <button class="es-btn" :aria-label="$t('editorText.zoomIn')" @click="ui.zoomDiff(1)">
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

<style scoped src="./styles/SnippetStatusBar.css"></style>
