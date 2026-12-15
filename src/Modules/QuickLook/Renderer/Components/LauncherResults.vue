<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import { dotTags } from '../../Domain/dotTags'
import { enterHintKey } from '../../Domain/enterHintKey'
import type { QuickLookRow } from '../../Domain/QuickLookRow'
import { rowMark } from '../../Domain/rowMark'
import type { RowPaint } from '../RowPaint'

// The launcher's rows. It scrolls its own selection into view, so the
// selection cannot walk off the bottom.
const props = defineProps<{
  results: readonly QuickLookRow[]
  isCopied: boolean
  copiedIndex: number
  isToolsOpen: boolean
  newKey: string
  paint: RowPaint
}>()
const selected = defineModel<number>('selected', { required: true })
const emit = defineEmits<{ choose: [row: number] }>()

// One click does what Enter does on the row. The second click of a
// double click is dropped: it opened the tools and shut them again.
function activate(row: number, clicked: MouseEvent): void {
  if (clicked.detail > 1) return
  selected.value = row
  emit('choose', row)
}

const rowsEl = ref<HTMLElement | null>(null)
watch(selected, (row) => rowsEl.value?.children[row]?.scrollIntoView({ block: 'nearest' }))

const ENTER = '↵'
const mark = (row: QuickLookRow): ReturnType<typeof rowMark> =>
  rowMark(row, { isToolsOpen: props.isToolsOpen, iconOf: props.paint.iconOf })
const selectedHint = computed(() => enterHintKey(props.results[selected.value], props.isToolsOpen))
const dotsOf = (row: QuickLookRow): string[] => dotTags(row, props.paint.tagsBeforeMore)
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
  copied: props.isCopied && place === props.copiedIndex,
  section: row.kind === 'tools',
  sub: row.kind === 'command' && row.isRecent !== true,
  'ql-res-create': row.kind === 'create'
})
</script>

<template>
  <ul ref="rowsEl" class="ql-results">
    <li v-if="!results.length" class="ql-empty">
      {{ $t('quickLookResults.noSnippetOrToolMatches') }}
    </li>
    <template v-for="(row, place) in results" :key="rowKey(row)">
      <li v-if="row.kind === 'label'" class="ql-label">{{ $t(row.nameKey ?? '') }}</li>
      <li
        v-else
        class="ql-res"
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
          <AppIcon :name="mark(row).icon" />
        </span>
        <span v-if="row.kind === 'create'" class="ql-name">{{
          $t('quickLookResults.createSnippet', { name: row.name })
        }}</span>
        <span v-else class="ql-name">{{ row.nameKey ? $t(row.nameKey) : row.name }}</span>
        <span v-if="dotsOf(row).length" class="ql-dots" :data-tip="dotsOf(row).join(', ')">
          <span v-for="tag in dotsOf(row)" :key="tag" class="tag-word" :style="tagStyle(tag)">
            <span class="tw-dot"></span>
          </span>
        </span>
        <span v-if="row.kind === 'command'" class="ql-kind">{{ row.action }}</span>
        <span v-else-if="row.kind === 'tools'" class="ql-kind">{{
          $t('quickLookResults.toolCount', row.count ?? 0, { named: { n: row.count ?? 0 } })
        }}</span>
        <kbd v-else-if="row.kind === 'create'" class="ql-kbd">{{ newKey }}</kbd>
        <span v-if="place === selected && selectedHint !== null" class="ql-hint">
          {{ $t(selectedHint) }} <kbd class="ql-kbd">{{ ENTER }}</kbd>
        </span>
        <Transition name="ql-copychip">
          <span v-if="isCopied && place === copiedIndex" class="ql-res-copied" aria-live="polite">
            <AppIcon name="check" /> {{ $t('common.copied') }}
          </span>
        </Transition>
      </li>
    </template>
  </ul>
</template>

<style scoped src="../Styles/QuickLook.css"></style>
