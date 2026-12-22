<script setup lang="ts">
import { computed } from 'vue'
import { t } from '../../../../Shared/Ui/Locale/t'
import { hasSplitPanes } from '../../Domain/ViewOption/hasSplitPanes'
import type { ComparisonStore } from '../ComparisonStore/ComparisonStore'
import type { SideName } from '../ComparisonStore/ComparisonState'
import type { LoadedSide } from '../ComparisonStore/LoadedSide'

// The name of each side, at the top right of its pane: pressing one
// replaces that side.
const props = defineProps<{ store: ComparisonStore }>()

const SIDE_KEYS = { left: 'common.left', right: 'common.right' } as const
const SIDES: readonly SideName[] = ['left', 'right']

const isSplit = computed(() => hasSplitPanes(props.store.view()))
const loaded = computed(() =>
  SIDES.flatMap((side) => {
    const file = props.store[side]
    return file ? [{ side, file }] : []
  })
)
const replaceLabel = (side: SideName, file: LoadedSide): string =>
  t('paneLabels.replace', { side: t(SIDE_KEYS[side]), name: file.name })
const tipOf = (side: SideName, file: LoadedSide): string => {
  const path = file.path ?? ''
  return path === '' ? replaceLabel(side, file) : path
}
</script>

<template>
  <div class="pane-labels" :class="isSplit ? 'split' : 'joined'">
    <template v-for="({ side, file }, place) in loaded" :key="side">
      <span v-if="place > 0 && !isSplit" class="pane-sep" aria-hidden="true">↔</span>
      <button
        type="button"
        class="pane-label"
        :data-side="side"
        :data-tip="tipOf(side, file)"
        :aria-label="replaceLabel(side, file)"
        @click="store.pick(side)"
      >
        {{ file.name }}
      </button>
    </template>
  </div>
</template>

<style scoped src="../Styles/PaneLabels.css"></style>
