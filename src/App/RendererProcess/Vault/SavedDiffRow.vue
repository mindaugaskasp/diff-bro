<script setup lang="ts">
// openSealed rejects an unverified import, so every stored external diff earns its trust mark.
import { computed } from 'vue'
import { rowFormatKey, rowTags } from '../../../Modules/Comparison/renderer'
import {
  DIFF_DRAG_TYPE,
  RowMeta,
  setRowDragPayload,
  tagsOffSection
} from '../../../Modules/Snippets/renderer'
import ActionMenu from '../../../Shared/Ui/Menu/ActionMenu.vue'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import { injectRowReorder } from '../../../Shared/Ui/Row/injectRowReorder'
import { rowKind } from '../../../Shared/Ui/Row/rowKind'
import { t } from '../../../Shared/Ui/Locale/t'
import { countdownClock } from './countdownClock'
import { diffLifetime } from './diffLifetime'
import { hasOpenedSavedDiff } from './hasOpenedSavedDiff'
import { revealStore } from './revealStore'
import { useDiffStore } from '../Comparison/useDiffStore'
import { useImageExportStore } from '../ImageExport/useImageExportStore'
import { useRowTags } from '../Sidebar/useRowTags'
import { useShareStore } from '../Sharing/useShareStore'
import { useSnippetStore } from '../Snippets/useSnippetStore'
import { useStorageFolder } from './useStorageFolder'
import { useUiStore } from '../Window/useUiStore'
import { useVaultStore } from './useVaultStore'

type SavedDiff = ReturnType<ReturnType<typeof useVaultStore>['ownActive']>[number]

// Which reorderable list the row is in, where in the whole group, and the tag
// section it is listed under.
const props = withDefaults(
  defineProps<{ entry: SavedDiff; group?: string; index?: number | undefined; section?: string }>(),
  { group: '', index: -1, section: '' }
)

const vault = useVaultStore()
const reorder = injectRowReorder()
const shell = useUiStore()
const share = useShareStore()
const imageExport = useImageExportStore()
const comparison = useDiffStore()
const storageFolder = useStorageFolder()
const snippetStore = useSnippetStore()

const isNew = computed(() => shell.lastCreatedRowId === props.entry.id)
const formatKey = computed(() => rowFormatKey(props.entry))
const kind = computed(() => rowKind(formatKey.value))
const { shown: shownTags } = useRowTags(() => tagsOffSection(rowTags(props.entry), props.section))
const lifetime = computed(() => diffLifetime(props.entry.expiresAt, countdownClock.value))
const lifeText = computed(() =>
  lifetime.value.textKey ? t(lifetime.value.textKey, { ...lifetime.value.remaining }) : ''
)
// Only the last stretch and the end are loud; until then it is one more fact about the row.
const isUrgent = computed(
  () => lifetime.value.state === 'soon' || lifetime.value.state === 'expired'
)

const title = computed(() => {
  const sender = props.entry.from
  const from = sender ? t('savedDiffRow.fromSender', { who: sender }) : ''
  const loc = storageFolder.value ? t('savedDiffRow.savedIn', { dir: storageFolder.value }) : ''
  return t('savedDiffRow.openTip', { name: props.entry.name, from, loc })
})

async function open(): Promise<void> {
  if (!(await hasOpenedSavedDiff(props.entry.id)))
    comparison.showNotice(t('savedDiffRow.expiredOrUndecryptable'))
}

// Both payloads on one drag: the pane reads the compare type, a sibling row
// reads the reorder one. Where it lands decides which gesture it was.
function onDragStart(pressed: DragEvent): void {
  setRowDragPayload(pressed.dataTransfer, DIFF_DRAG_TYPE, [props.entry.id])
  reorder.onDragStart(pressed, { group: props.group, index: props.index })
}
const moreItems = computed(() => [
  ...(props.entry.format === 'excel'
    ? []
    : [{ action: 'export', label: t('savedDiffRow.exportAsImage'), icon: 'image' }]),
  { action: 'reveal', label: t('showInFolder.label'), icon: 'folder' }
])
function onMore(action: string): void {
  if (action === 'export') void imageExport.exportSaved(props.entry.id)
  else revealStore('vault')
}
</script>

<template>
  <li
    class="diff"
    :class="[
      {
        favorite: entry.favorite,
        external: entry.from,
        'is-new': isNew,
        'is-moved': shell.lastMovedRowId === entry.id
      },
      reorder.classFor(group, index)
    ]"
    :data-new-row="isNew ? entry.id : null"
    draggable="true"
    @keydown="reorder.onRowKey($event, { group, index })"
    @dragstart="onDragStart"
    v-on="reorder.handlersFor(group, index)"
  >
    <button
      class="star"
      :class="{ on: entry.favorite }"
      :data-tip="
        entry.favorite ? $t('savedDiffRow.removeFromFavorites') : $t('savedDiffRow.pinToTheTop')
      "
      :aria-label="
        entry.favorite ? $t('savedDiffRow.unfavorite') : $t('savedDiffRow.favoritePinToTop')
      "
      @click="vault.toggleFavorite(entry.id)"
    >
      <AppIcon :name="entry.favorite ? 'star-filled' : 'star'" />
    </button>

    <button
      class="stack"
      :data-tip="title"
      @pointerdown="shell.clearNewRow(entry.id)"
      @click="open"
    >
      <span
        class="glyph-well row-well"
        :data-hue="entry.from ? 'received' : 'diff'"
        :data-tip="
          formatKey
            ? $t('savedDiffRow.formatTip', { format: formatKey })
            : $t('savedDiffRow.plainTextComparison')
        "
      >
        <AppIcon :name="kind.icon" />
      </span>
      <span class="lines">
        <span class="l1">
          <span class="name">{{ entry.name }}</span>
          <span v-if="isNew" class="new-badge">{{ $t('newRow.badge') }}</span>
        </span>
        <RowMeta
          :store="snippetStore"
          :kind-key="kind.labelKey"
          :note="isUrgent ? '' : lifeText"
          :tags="shownTags"
        >
          <span v-if="isUrgent" class="state-chip" :class="lifetime.state">{{ lifeText }}</span>
          <template v-if="entry.from">
            <span class="from">{{ $t('savedDiffRow.from', { who: entry.from }) }}</span>
            <span class="trust-mark" :data-tip="$t('savedDiffRow.verifiedTheSignatureMatchedA')">
              <AppIcon name="shield-check" />
            </span>
          </template>
        </RowMeta>
      </span>
    </button>

    <span class="diffacts">
      <button
        v-if="entry.from && entry.format !== 'excel'"
        class="row-btn"
        :data-tip="$t('savedDiffRow.exportThisDiffAsA')"
        :aria-label="$t('savedDiffRow.exportAsImage')"
        @click="imageExport.exportSaved(entry.id)"
      >
        <AppIcon name="image" />
      </button>
      <button
        class="row-btn"
        :data-tip="$t('savedDiffRow.editThisDiffSTags')"
        :aria-label="$t('savedDiffRow.editTags')"
        @click="vault.requestRetag(entry.id)"
      >
        <AppIcon name="tag" />
      </button>
      <button
        v-if="!entry.from"
        class="row-btn"
        :data-tip="$t('savedDiffRow.sealThisDiffForThe')"
        :aria-label="$t('savedDiffRow.shareAsSealedFile')"
        @click="share.shareEntry(entry.id)"
      >
        <AppIcon name="share" />
      </button>
      <ActionMenu
        v-if="!entry.from"
        :label="$t('savedDiffRow.moreActions')"
        :items="moreItems"
        @pick="onMore"
      />
      <button
        class="row-btn delete"
        :data-tip="$t('savedDiffRow.deleteThisSavedDiffNow')"
        :aria-label="$t('savedDiffRow.deleteNow')"
        @click="vault.requestDelete(entry.id, entry.name)"
      >
        <AppIcon name="trash" />
      </button>
    </span>
  </li>
</template>

<style scoped src="./Styles/SavedDiffRow.css"></style>
