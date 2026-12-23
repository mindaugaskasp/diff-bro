<script setup lang="ts">
import { ref, watch } from 'vue'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import { optionId } from '../../../../Shared/Ui/Search/optionId'
import { dotTags } from '../../Domain/dotTags'
import type { QuickLookRow } from '../../Domain/QuickLookRow'
import { rowMark } from '../../Domain/rowMark'
import { LAUNCHER_ROWS_ID } from '../launcherRowsId'
import type { RowPaint } from '../RowPaint'

// The launcher's rows. It scrolls its own selection into view, so the
// selection cannot walk off the bottom.
const props = defineProps<{
  results: readonly QuickLookRow[]
  isCopied: boolean
  copiedIndex: number
  isToolsOpen: boolean
  isLibraryOpen: boolean
  newKey: string
  paint: RowPaint
}>()
const selected = defineModel<number>('selected', { required: true })
const emit = defineEmits<{ choose: [row: number] }>()

// One click does what Enter does on the row. The second click of a
// double click is dropped: it opened a fold and shut it again.
function activate(row: number, clicked: MouseEvent): void {
  if (clicked.detail > 1) return
  selected.value = row
  emit('choose', row)
}

const rowsEl = ref<HTMLElement | null>(null)
watch(selected, (row) => rowsEl.value?.children[row]?.scrollIntoView({ block: 'nearest' }))

const mark = (row: QuickLookRow): ReturnType<typeof rowMark> =>
  rowMark(row, {
    isToolsOpen: props.isToolsOpen,
    isLibraryOpen: props.isLibraryOpen,
    iconOf: props.paint.iconOf
  })
const badgesOf = (row: QuickLookRow): string[] => {
  const badge = mark(row).badge
  return badge === null ? [] : [badge]
}
const COUNT_KEYS = {
  tools: 'quickLookResults.toolCount',
  library: 'quickLookResults.snippetCount'
} as const
const isCopiedRow = (place: number): boolean => props.isCopied && place === props.copiedIndex
const iconOf = (row: QuickLookRow, place: number): string =>
  isCopiedRow(place) ? 'check' : mark(row).icon
const tagsOf = (row: QuickLookRow): string[] => dotTags(row, Number.POSITIVE_INFINITY)
const tagStyle = (tag: string): Record<string, string | undefined> => ({
  '--tc': props.paint.tagColor(tag) ?? undefined
})
const colorStyle = (row: QuickLookRow): Record<string, string> | undefined => {
  const hex = props.paint.rowColorHex(row.color)
  return hex === null ? undefined : { '--snip-color': hex }
}
const rowKey = (row: QuickLookRow): string =>
  row.kind + row.id + (row.isRecent === true ? ':recent' : '')
const rowClass = (row: QuickLookRow, place: number): Record<string, boolean> => ({
  sel: place === selected.value,
  copied: isCopiedRow(place),
  section: row.kind === 'tools' || row.kind === 'library',
  sub: row.isFolded === true || (row.kind === 'command' && row.isRecent !== true),
  'ql-res-create': row.kind === 'create'
})
</script>

<template>
  <ul :id="LAUNCHER_ROWS_ID" ref="rowsEl" class="ql-results" role="listbox">
    <li v-if="!results.length" class="ql-empty" role="presentation">
      {{ $t('quickLookResults.noSnippetOrToolMatches') }}
    </li>
    <template v-for="(row, place) in results" :key="rowKey(row)">
      <li v-if="row.kind === 'label'" class="ql-label" role="presentation">
        {{ $t(row.nameKey ?? '') }}
      </li>
      <li
        v-else-if="row.kind === 'notice'"
        class="ql-notice"
        role="presentation"
        :data-notice="row.id"
      >
        {{ $t(row.nameKey ?? '') }}
      </li>
      <li v-else-if="row.kind === 'more'" class="ql-label ql-more">
        {{ $t('common.moreMatches', { n: row.count }) }}
      </li>
      <li
        v-else
        :id="optionId(LAUNCHER_ROWS_ID, place)"
        class="ql-res"
        role="option"
        :aria-selected="place === selected"
        :class="rowClass(row, place)"
        :data-color="paint.rowColorId(row.color)"
        :style="colorStyle(row)"
        @click="activate(place, $event)"
      >
        <span
          class="ql-mark"
          :class="mark(row).isBare ? 'bare' : 'glyph-well row-well'"
          :data-hue="mark(row).hue"
        >
          <AppIcon :name="iconOf(row, place)" />
        </span>
        <span v-if="row.kind === 'create' && row.name === ''" class="ql-name">{{
          $t('quickLookSearch.newSnippet')
        }}</span>
        <span v-else-if="row.kind === 'create'" class="ql-name">{{
          $t('quickLookResults.createSnippet', { name: row.name })
        }}</span>
        <span v-else class="ql-name">{{ row.nameKey ? $t(row.nameKey) : row.name }}</span>
        <span v-for="badge in badgesOf(row)" :key="badge" class="ql-badge" :data-badge="badge">
          <AppIcon :name="badge" />
        </span>
        <span v-if="tagsOf(row).length" class="ql-tags" :data-tip="tagsOf(row).join(', ')">
          <span
            v-for="tag in tagsOf(row).slice(0, 1)"
            :key="tag"
            class="tag-word"
            :style="tagStyle(tag)"
          >
            <span class="tw-dot"></span>
            <span class="tw-label">{{ tag }}</span>
          </span>
          <span v-if="tagsOf(row).length > 1" class="tw-more">+{{ tagsOf(row).length - 1 }}</span>
        </span>
        <span v-if="row.kind === 'command'" class="ql-kind">{{ row.action }}</span>
        <span v-else-if="row.kind === 'tools' || row.kind === 'library'" class="ql-kind">{{
          $t(COUNT_KEYS[row.kind], row.count ?? 0, { named: { n: row.count ?? 0 } })
        }}</span>
        <kbd v-else-if="row.kind === 'create'" class="ql-kbd">{{ newKey }}</kbd>
      </li>
    </template>
  </ul>
</template>

<style scoped src="../Styles/QuickLook.css"></style>
