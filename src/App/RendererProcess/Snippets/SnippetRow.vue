<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import {
  RowMeta,
  isSecret,
  languageOf,
  ownTags,
  rowColorHex,
  rowColorId,
  tagsOffSection,
  useSnippetDrag
} from '../../../Modules/Snippets/renderer'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import { injectRowReorder } from '../../../Shared/Ui/Row/injectRowReorder'
import { rowKind } from '../../../Shared/Ui/Row/rowKind'
import ShowInFolderButton from '../../../Shared/Ui/Control/ShowInFolderButton.vue'
import { presentOf } from '../../../Shared/Kernel/presentOf'
import { revealStore } from '../Vault/revealStore'
import { colorMenuAnchor } from './colorMenuAnchor'
import { useSnippetRowActions } from './snippetComposables'
import { useRowTags } from '../Sidebar/useRowTags'
import { useSnippetStore } from './useSnippetStore'
import { useUiStore } from '../Window/useUiStore'

type SnippetEntry = ReturnType<typeof useSnippetStore>['entries'][number]

const props = withDefaults(
  defineProps<{
    entry: SnippetEntry
    isFavorite?: boolean
    // Which reorderable group this row is in, and where in the full group.
    group?: string
    index?: number | undefined
    // The tag section it is listed under, whose tags the row need not repeat.
    section?: string
  }>(),
  { isFavorite: false, group: '', index: -1, section: '' }
)

const store = useSnippetStore()
const shell = useUiStore()
const { copySnippet, viewDiagram, openUrl, openLink } = useSnippetRowActions(() => props.entry)
const { startDrag } = useSnippetDrag()
const reorder = injectRowReorder()
const isNew = computed(() => shell.lastCreatedRowId === props.entry.id)
const rowState = computed(() => ({
  favorite: props.isFavorite,
  'is-new': isNew.value,
  'is-moved': shell.lastMovedRowId === props.entry.id
}))

const lang = computed(() => languageOf(props.entry))
const kind = computed(() => rowKind(lang.value))
const isDiagram = computed(() => lang.value === 'mermaid')
const isClaude = computed(() => lang.value === 'claude')
const isUrl = computed(() => lang.value === 'url')
const { shown: shownTags } = useRowTags(() => tagsOffSection(ownTags(props.entry), props.section))
const colorHex = computed(() => rowColorHex(props.entry.color))
const row = useTemplateRef<HTMLElement>('row')
const openColorMenu = (pressed: MouseEvent): void => {
  const anchor = colorMenuAnchor(pressed, presentOf(row.value, 'the snippet row'))
  shell.rowColorMenu = { id: props.entry.id ?? '', ...anchor }
}

// Both payloads on one drag: the pane reads the compare type, a sibling row
// reads the reorder one. Which gesture it was is decided by where it lands.
function onDragStart(dragged: DragEvent): void {
  startDrag(dragged, props.entry)
  reorder.onDragStart(dragged, { group: props.group, index: props.index })
}
</script>

<template>
  <li
    ref="row"
    class="row"
    :class="[rowState, reorder.classFor(group, index)]"
    :data-new-row="isNew ? entry.id : null"
    :data-snippet-id="entry.id"
    :data-color="rowColorId(entry.color)"
    :style="colorHex ? { '--snip-color': colorHex } : null"
    :draggable="!isSecret(entry)"
    @dragstart="onDragStart($event)"
    @contextmenu.prevent="openColorMenu($event)"
    @keydown="reorder.onRowKey($event, { group, index })"
    v-on="reorder.handlersFor(group, index)"
  >
    <button
      class="entry"
      draggable="false"
      @pointerdown="shell.clearNewRow(entry.id ?? '')"
      @click="store.editingSnippet = { id: entry.id ?? null }"
    >
      <span
        class="glyph-well row-well"
        data-hue="snippet"
        :data-tip="$t('snippetRow.languageTip', { lang })"
      >
        <AppIcon :name="kind.icon" />
      </span>
      <span class="row-2-text">
        <span class="nm-line">
          <AppIcon
            v-if="isSecret(entry)"
            class="secret-mark"
            name="lock"
            :data-tip="$t('snippetRow.secretNotice')"
          />
          <span class="nm">{{ entry.name }}</span>
        </span>
        <RowMeta
          :store="store"
          :kind-key="kind.labelKey"
          :vars="entry.vars ?? []"
          :tags="shownTags"
        />
      </span>
    </button>
    <span v-if="isNew" class="new-badge">{{ $t('newRow.badge') }}</span>
    <button
      class="star"
      draggable="false"
      :class="{ on: isFavorite }"
      :data-tip="isFavorite ? $t('snippetRow.unfavorite') : $t('snippetRow.favorite')"
      :aria-label="isFavorite ? $t('snippetRow.unfavorite') : $t('snippetRow.favoritePinToTop')"
      @click="store.toggleFavorite(entry.id ?? null)"
    >
      <AppIcon :name="isFavorite ? 'star-filled' : 'star'" />
    </button>
    <span class="rowacts" draggable="false">
      <button
        v-if="isDiagram"
        class="row-btn"
        :data-tip="$t('snippetRow.diagram')"
        :aria-label="$t('snippetRow.viewDiagram')"
        @click="viewDiagram()"
      >
        <AppIcon name="diagram" />
      </button>
      <button
        v-if="isUrl"
        class="row-btn"
        :data-tip="$t('snippetRow.open')"
        :aria-label="$t('snippetRow.openLinkInBrowser')"
        @click="openUrl"
      >
        <AppIcon name="link" />
      </button>
      <button
        v-if="isClaude"
        class="row-btn"
        :data-tip="$t('snippetRow.open')"
        :aria-label="$t('snippetRow.openClaudeLink')"
        @click="openLink"
      >
        <AppIcon name="link" />
      </button>
      <button
        class="row-btn"
        :data-tip="$t('common.copy')"
        :aria-label="$t('snippetRow.copyToClipboard')"
        @click="copySnippet()"
      >
        <AppIcon name="copy" />
      </button>
      <ShowInFolderButton @reveal="revealStore('snippets')" />
      <button
        class="row-btn delete"
        :data-tip="$t('snippetRow.delete')"
        :aria-label="$t('snippetRow.delete')"
        @click="store.requestDelete('snippet', entry.id ?? '', entry.name)"
      >
        <AppIcon name="trash" />
      </button>
    </span>
  </li>
</template>

<style scoped src="./Styles/SnippetRow.css"></style>
