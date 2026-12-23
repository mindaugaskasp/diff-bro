<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  SnippetSecretMask,
  isSecret,
  languageOf,
  useVersionPair,
  versionRows
} from '../../../Modules/Snippets/renderer'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import { ageOf } from '../../../Shared/Ui/Row/ageOf'
import { t } from '../../../Shared/Ui/Locale/t'
import { useCopyFeedback } from '../../../Shared/Ui/Control/useCopyFeedback'
import { copyText } from '../Clipboard/copyText'
import { useHistoryResize } from './useHistoryResize'
import { useMonacoDiffPane } from '../Editor/useMonacoDiffPane'
import { useSnippetStore } from './useSnippetStore'

type VersionRow = ReturnType<typeof versionRows>[number]

const props = defineProps<{ snippetId: string }>()
const emit = defineEmits<{ close: [] }>()
const store = useSnippetStore()
const entry = computed(() => store.entries.find((candidate) => candidate.id === props.snippetId))
const rows = computed(() => versionRows(entry.value))
const hasEarlier = computed(() => rows.value.length > 1)
const language = computed(() => languageOf(entry.value))

// A secret's history opens masked, like its editor; reveal is per-open.
const isRevealed = ref(false)
const isMasked = computed(() => isSecret(entry.value) && !isRevealed.value)

const textAt = async (index: number): Promise<string> => {
  const id = entry.value?.id ?? null
  const text = index === -1 ? await store.load(id) : await store.loadVersion(id, index)
  return text ?? ''
}
const { selected, pair, select: selectPair } = useVersionPair(textAt)

// -1 is current, whose predecessor is the newest stored version; the oldest
// version diffs against nothing, so its whole content is the change.
async function select(index: number): Promise<void> {
  if (!entry.value) return
  const previous = index === -1 ? entry.value.history.length - 1 : index - 1
  await selectPair(index, previous)
}
void select(-1)
watch(hasEarlier, () => void select(-1))
watch(entry, (shown) => {
  if (!shown) emit('close')
})

const container = ref<HTMLElement | null>(null)
const { stats } = useMonacoDiffPane({
  container,
  original: computed(() => pair.value.before),
  modified: computed(() => pair.value.after),
  language
})

const { copied, flash } = useCopyFeedback()
async function copyVersion(): Promise<void> {
  if (!pair.value.after) return
  const copiedText = await copyText(pair.value.after)
  if (copiedText.ok) flash()
}

const stamp = (savedAt: number): string =>
  new Date(savedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
function agedLabel(savedAt: number): string {
  const age = ageOf(savedAt)
  return age === 'now' ? t('snippetHistoryDialog.justNow') : t('snippetHistoryDialog.ago', { age })
}
const rowLabel = (row: VersionRow): string =>
  row.index === -1 ? t('snippetHistoryDialog.current') : agedLabel(row.at)
const selectedRow = computed(() => rows.value.find((row) => row.index === selected.value))

const panel = ref<HTMLElement | null>(null)
const { width, start, reset } = useHistoryResize(
  () => panel.value?.parentElement?.clientWidth ?? window.innerWidth
)
</script>

<template>
  <aside
    v-if="entry"
    ref="panel"
    class="hist-panel"
    :style="{ width: `${width}px` }"
    :aria-label="$t('snippetHistoryDialog.title', { name: entry.name })"
  >
    <button
      class="hist-grip"
      :aria-label="$t('snippetHistoryDialog.resize')"
      :data-tip="$t('snippetHistoryDialog.resizeTip')"
      @pointerdown="start"
      @dblclick="reset"
    ></button>
    <div class="hist-head band">
      <span class="hist-title">{{ $t('snippetEditorActions.history') }}</span>
      <button class="btn btn-sm btn-icon" :aria-label="$t('common.close')" @click="emit('close')">
        <AppIcon name="x" />
      </button>
    </div>
    <ol class="hist-rail">
      <li v-for="row in rows" :key="row.index">
        <button
          class="hist-version"
          :class="{ on: selected === row.index }"
          :aria-current="selected === row.index || undefined"
          @click="select(row.index)"
        >
          <span class="hv-when">{{ rowLabel(row) }}</span>
          <span class="hv-meta">{{ stamp(row.at) }}</span>
        </button>
      </li>
    </ol>
    <div class="hist-band band">
      <span v-if="!hasEarlier" class="hb-text">{{ $t('snippetHistoryDialog.noEarlier') }}</span>
      <span v-else-if="selected === -1" class="hb-text">
        {{ $t('snippetHistoryDialog.isCurrent') }}
      </span>
      <span v-else class="hb-text">
        <strong>{{ selectedRow && rowLabel(selectedRow) }}</strong>
        <span class="hb-meta">{{ $t('snippetHistoryDialog.toCurrent') }}</span>
      </span>
      <span v-if="stats && !isMasked && hasEarlier" class="hb-stats">
        <span class="add">{{ $t('snippetHistoryDialog.added', { n: stats.additions }) }}</span>
        <span class="del">{{ $t('snippetHistoryDialog.removed', { n: stats.deletions }) }}</span>
      </span>
      <button
        v-if="isSecret(entry) && hasEarlier"
        class="btn btn-sm"
        :data-tip="
          isMasked
            ? $t('snippetEditorActions.showTheContents')
            : $t('snippetEditorActions.hideTheContentsAgain')
        "
        @click="isRevealed = !isRevealed"
      >
        <AppIcon :name="isMasked ? 'eye' : 'eye-off'" />
        {{ isMasked ? $t('snippetEditorActions.show') : $t('snippetEditorActions.hide') }}
      </button>
      <!-- Works while masked: copying without revealing is what a secret is for. -->
      <button
        v-if="selected !== -1"
        class="btn btn-sm"
        :class="{ copied }"
        :data-tip="$t('snippetHistoryDialog.copyTip')"
        @click="copyVersion"
      >
        {{ copied ? $t('common.copied') : $t('snippetHistoryDialog.copyVersion') }}
      </button>
    </div>
    <template v-if="hasEarlier">
      <div v-if="!isMasked" ref="container" class="hist-diff"></div>
      <div v-else class="hist-diff hist-masked"><SnippetSecretMask is-compact /></div>
    </template>
  </aside>
</template>

<style scoped src="./Styles/SnippetHistoryPanel.css"></style>
