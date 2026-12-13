<script setup>
// The launcher's result rows. Owns its own scroll-into-view, so the selection
// cannot walk off the bottom of the list.
import { ref, watch } from 'vue'
import { useSnippetStore } from '../../../App/Renderer/useSnippetStore'
import { dotTags as ownDotTags, enterHintKey, rowMark } from '../../../Modules/QuickLook/renderer'
import { TAGS_BEFORE_MORE } from '../../../Modules/Snippets/renderer'
import { rowKind } from '../utils/rowKind'

const dotTags = (row) => ownDotTags(row, TAGS_BEFORE_MORE)
import { rowColorHex, rowColorId } from '../../../Modules/Snippets/renderer'
import { isMac } from '../keys'
import AppIcon from '../../../Shared/Ui/AppIcon.vue'

const props = defineProps({
  results: { type: Array, required: true },
  copied: { type: Boolean, default: false },
  copiedIndex: { type: Number, default: -1 },
  toolsOpen: { type: Boolean, default: false }
})
const selected = defineModel('selected', { type: Number, required: true })
const emit = defineEmits(['choose'])

// One click does exactly what ↵ does on that row. Selecting without activating
// left a tool, the Tools header and the create row looking dead to the pointer —
// nothing on them says a second click is what opens them.
//
// The REPEAT is dropped: double-click was the activator until this changed, so
// it is the gesture most likely to arrive out of habit, and acting on both
// clicks opened the Tools section and shut it again in one gesture.
function activate(i, e) {
  if (e.detail > 1) return
  selected.value = i
  emit('choose', i)
}

const store = useSnippetStore()
const listEl = ref(null)
watch(selected, (i) => listEl.value?.children?.[i]?.scrollIntoView({ block: 'nearest' }))

const ENTER = '↵'
const NEW_KEY = isMac ? '⌘N' : 'Ctrl+N'
const mark = (it) =>
  rowMark(it, { isToolsOpen: props.toolsOpen, iconOf: (lang) => rowKind(lang).icon })
const hintKey = (it) => enterHintKey(it, props.toolsOpen)
const tagStyle = (tag) => ({ '--tc': store.colorOf(tag) })
// The snippet's own colour, painted the way the sidebar row paints it.
const colorStyle = (it) => {
  const hex = rowColorHex(it.color)
  return hex ? { '--snip-color': hex } : null
}

const rowKey = (it) => it.kind + it.id + (it.isRecent ? ':recent' : '')

const resClass = (i) => ({
  sel: i === selected.value,
  copied: props.copied && i === props.copiedIndex,
  section: props.results[i]?.kind === 'tools',
  sub: props.results[i]?.kind === 'command' && !props.results[i].isRecent,
  'ql-res-create': props.results[i]?.kind === 'create'
})
</script>

<template>
  <ul ref="listEl" class="ql-results">
    <li v-if="!results.length" class="ql-empty">
      {{ $t('quickLookResults.noSnippetOrToolMatches') }}
    </li>
    <template v-for="(it, i) in results" :key="rowKey(it)">
      <li v-if="it.kind === 'label'" class="ql-label">{{ $t(it.nameKey) }}</li>
      <li
        v-else
        class="ql-res"
        :class="resClass(i)"
        :data-color="rowColorId(it.color)"
        :style="colorStyle(it)"
        @click="activate(i, $event)"
      >
        <span
          class="ql-mark"
          :class="mark(it).isBare ? 'bare' : 'glyph-well row-well'"
          :data-hue="mark(it).hue"
        >
          <AppIcon :name="mark(it).icon" />
        </span>
        <span v-if="it.kind === 'create'" class="ql-name">{{
          $t('quickLookResults.createSnippet', { name: it.name })
        }}</span>
        <span v-else class="ql-name">{{ it.nameKey ? $t(it.nameKey) : it.name }}</span>
        <span v-if="dotTags(it).length" class="ql-dots" :data-tip="dotTags(it).join(', ')">
          <span v-for="tag in dotTags(it)" :key="tag" class="tag-word" :style="tagStyle(tag)">
            <span class="tw-dot"></span>
          </span>
        </span>
        <span v-if="it.kind === 'command'" class="ql-kind">{{ it.action }}</span>
        <span v-else-if="it.kind === 'tools'" class="ql-kind">{{
          $t('quickLookResults.toolCount', it.count, { named: { n: it.count } })
        }}</span>
        <kbd v-else-if="it.kind === 'create'" class="ql-kbd">{{ NEW_KEY }}</kbd>
        <span v-if="i === selected && hintKey(it)" class="ql-hint">
          {{ $t(hintKey(it)) }} <kbd class="ql-kbd">{{ ENTER }}</kbd>
        </span>
        <Transition name="ql-copychip">
          <span v-if="copied && i === copiedIndex" class="ql-res-copied" aria-live="polite">
            <AppIcon name="check" /> {{ $t('common.copied') }}
          </span>
        </Transition>
      </li>
    </template>
  </ul>
</template>

<style scoped src="./styles/QuickLook.css"></style>
