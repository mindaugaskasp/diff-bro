<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import { usePopover } from '../../../../Shared/Ui/Menu/usePopover'
import { canIgnoreWhitespace } from '../../Domain/ViewOption/canIgnoreWhitespace'
import { canSplitView } from '../../Domain/ViewOption/canSplitView'
import type { ComparisonStore, ViewOption } from '../ComparisonStore/ComparisonStore'

// The display toggles that apply to this comparison, behind one button.
const props = defineProps<{ store: ComparisonStore }>()
const { open, toggle, close, onKeydown, backdrop } = usePopover()

interface Row {
  readonly option: ViewOption
  readonly labelKey: string
  readonly isAvailable: boolean
  // What the option is until the reader changes it.
  readonly isOnByDefault: boolean
}

const rowOf = (
  ...[option, labelKey, isAvailable, isOnByDefault]: [ViewOption, string, boolean, boolean]
): Row => ({ option, labelKey, isAvailable, isOnByDefault })

// The structure toggle leads: it decides which rows follow, so none moves under the pointer.
const rows = computed((): Row[] => {
  const { store } = props
  const view = store.view()
  const hasStructure = store.canCompareStructure() || store.canCompareDiagram()
  const isDiagram = store.comparableKind() === 'diagram'
  return [
    rowOf('semanticView', store.structureLabelKey(), hasStructure, false),
    rowOf('renderSideBySide', 'appToolbar.splitView', canSplitView(view), true),
    rowOf('ignoreTrimWhitespace', 'appToolbar.ignoreWhitespace', canIgnoreWhitespace(view), false),
    rowOf('diagramFocus', 'appToolbar.focusOnChanges', isDiagram, true)
  ].filter((row) => row.isAvailable)
})

// The options the reader has changed, and not the ones that are on: two
// are on by default, and a count of those would say nothing.
const changedCount = computed(
  () => rows.value.filter((row) => props.store[row.option] !== row.isOnByDefault).length
)
defineExpose({ close })
</script>

<template>
  <span class="anchor" @keydown="onKeydown">
    <button
      class="btn btn-sm"
      :class="{ active: open, 'btn-square': changedCount === 0 }"
      :aria-expanded="open"
      aria-haspopup="true"
      :aria-label="$t('appToolbar.view')"
      :disabled="rows.length === 0"
      :data-tip="$t('appToolbar.tips.view')"
      @click="toggle"
    >
      <AppIcon name="sliders" />
      <span v-if="changedCount > 0" class="btn-count">{{ changedCount }}</span>
    </button>
    <div v-if="open" class="popover" role="group" :aria-label="$t('appToolbar.view')">
      <label v-for="row in rows" :key="row.option" class="popover-row">
        <span class="popover-line">
          <input
            type="checkbox"
            :checked="store[row.option]"
            @change="store.setViewOption(row.option, !store[row.option])"
          />
          {{ $t(row.labelKey) }}
        </span>
      </label>
    </div>
  </span>
  <Teleport to="body">
    <div
      v-if="open"
      class="popover-backdrop"
      @pointerdown="backdrop.onPointerDown"
      @click="backdrop.onClick"
    />
  </Teleport>
</template>

<style scoped src="../Styles/ViewOptionsMenu.css"></style>
