<script setup>
import { computed } from 'vue'
import { useSnippetStore } from '../../../App/Renderer/useSnippetStore'
import { languageOf } from '../../../Modules/Snippets/renderer'
import { rowKind } from '../../../Shared/Ui/rowKind'
import { isSecret, ownTags } from '../../../Modules/Snippets/renderer'
import { shapeCheck } from '../../../Shared/Ui/shapeCheck'
import AppIcon from '../../../Shared/Ui/AppIcon.vue'
import ShowInFolderButton from '../../../Shared/Ui/ShowInFolderButton.vue'
import { revealStore } from '../../../App/Renderer/revealStore'
import { RowMeta } from '../../../Modules/Snippets/renderer'
import { useSnippetDrag } from '../../../Modules/Snippets/renderer'
import { injectRowReorder } from '../../../Shared/Ui/injectRowReorder'
import { useUiStore } from '../../../App/Renderer/useUiStore'
import { useRowTags } from '../../../App/Renderer/useRowTags'
import { useSnippetRowActions } from '../../../App/Renderer/snippetComposables'
import { rowColorHex, rowColorId } from '../../../Modules/Snippets/renderer'

const props = defineProps({
  entry: { type: Object, required: true, validator: shapeCheck('id', 'name', 'tags', 'createdAt') },
  favorite: { type: Boolean, default: false },
  /** Which reorderable list this row is in, and where in the FULL group. */
  group: { type: String, default: '' },
  index: { type: Number, default: -1 }
})

const store = useSnippetStore()
const ui = useUiStore()
const { copySnippet, viewDiagram, openUrl, openLink } = useSnippetRowActions(() => props.entry)
const { startDrag } = useSnippetDrag()
const reorder = injectRowReorder()
const rowState = computed(() => ({
  favorite: props.favorite,
  'is-new': isNew.value,
  'is-moved': ui.lastMovedRowId === props.entry.id
}))

const isNew = computed(() => ui.lastCreatedRowId === props.entry.id)
const lang = computed(() => languageOf(props.entry))
const kind = computed(() => rowKind(lang.value))
const isDiagram = computed(() => lang.value === 'mermaid')
const isClaude = computed(() => lang.value === 'claude')
const isUrl = computed(() => lang.value === 'url')
const { shown: shownTags } = useRowTags(() => ownTags(props.entry))
const colorHex = computed(() => rowColorHex(props.entry.color))
const openColorMenu = (e) => (ui.rowColorMenu = { id: props.entry.id, x: e.clientX, y: e.clientY })

// Both payloads on one drag: the pane reads the compare type, a sibling row
// reads the reorder one. Which gesture it was is decided by where it lands.
function onDragStart(e) {
  startDrag(e, props.entry)
  reorder.onDragStart(e, { group: props.group, index: props.index })
}
</script>

<template>
  <li
    class="row"
    :class="[rowState, reorder.classFor(group, index)]"
    :data-new-row="isNew ? entry.id : null"
    :data-snippet-id="entry.id"
    :data-color="rowColorId(entry.color)"
    :style="colorHex ? { '--snip-color': colorHex } : null"
    :draggable="!isSecret(entry)"
    @dragstart="onDragStart($event)"
    @contextmenu.prevent="openColorMenu($event)"
    v-on="reorder.handlersFor(group, index)"
  >
    <button
      class="entry"
      draggable="false"
      @pointerdown="ui.clearNewRow(entry.id)"
      @click="store.editingSnippet = { id: entry.id }"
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
      :class="{ on: favorite }"
      :data-tip="favorite ? $t('snippetRow.unfavorite') : $t('snippetRow.favorite')"
      :aria-label="favorite ? $t('snippetRow.unfavorite') : $t('snippetRow.favoritePinToTop')"
      @click="store.toggleFavorite(entry.id)"
    >
      <AppIcon :name="favorite ? 'star-filled' : 'star'" />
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
        @click="store.requestDelete('snippet', entry.id, entry.name)"
      >
        <AppIcon name="trash" />
      </button>
    </span>
  </li>
</template>

<style scoped src="./styles/SnippetRow.css"></style>
