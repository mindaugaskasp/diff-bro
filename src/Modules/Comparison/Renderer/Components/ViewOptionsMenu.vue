<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import { usePopover } from '../../../../Shared/Ui/Menu/usePopover'
import { canIgnoreWhitespace } from '../../Domain/ViewOption/canIgnoreWhitespace'
import { canSplitView } from '../../Domain/ViewOption/canSplitView'
import type { ComparisonStore, ViewOption } from '../ComparisonStore/ComparisonStore'

// The four display toggles behind one button. The panel is also where a
// toggle can say in a sentence why it is unavailable.
const props = defineProps<{ store: ComparisonStore }>()
const { open, toggle, close, onKeydown, backdrop } = usePopover()

interface Row {
  readonly option: ViewOption
  readonly labelKey: string
  readonly isAvailable: boolean
  readonly whyKey: string
  // What the option is until the reader changes it.
  readonly isOnByDefault: boolean
}

const rowOf = (
  ...[option, labelKey, isAvailable]: [ViewOption, string, boolean]
): Omit<Row, 'whyKey' | 'isOnByDefault'> => ({ option, labelKey, isAvailable })

// A diagram and delimited text both reach the structure toggle with no
// structured format, so availability is asked of the view.
const rows = computed((): Row[] => {
  const { store } = props
  const hasStructure = store.canCompareStructure() || store.canCompareDiagram()
  const isDiagram = store.comparableKind() === 'diagram'
  const view = store.view()
  return [
    {
      ...rowOf('renderSideBySide', 'appToolbar.splitView', canSplitView(view)),
      whyKey: 'appToolbar.why.split',
      isOnByDefault: true
    },
    {
      ...rowOf('semanticView', store.structureLabelKey(), hasStructure),
      whyKey: 'appToolbar.why.structure',
      isOnByDefault: false
    },
    {
      ...rowOf('ignoreTrimWhitespace', 'appToolbar.ignoreWhitespace', canIgnoreWhitespace(view)),
      whyKey: 'appToolbar.why.whitespace',
      isOnByDefault: false
    },
    {
      ...rowOf('diagramFocus', 'appToolbar.focusOnChanges', isDiagram),
      whyKey: 'appToolbar.why.focus',
      isOnByDefault: true
    }
  ]
})

// The options the reader has changed, and not the ones that are on: two
// are on by default, and a count of those would say nothing.
const changedCount = computed(
  () =>
    rows.value.filter((row) => row.isAvailable && props.store[row.option] !== row.isOnByDefault)
      .length
)
const isChecked = (input: EventTarget | null): boolean =>
  input instanceof HTMLInputElement && input.checked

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
      :data-tip="$t('appToolbar.tips.view')"
      @click="toggle"
    >
      <AppIcon name="sliders" />
      <span v-if="changedCount > 0" class="btn-count">{{ changedCount }}</span>
    </button>
    <div v-if="open" class="popover" role="group" :aria-label="$t('appToolbar.view')">
      <label
        v-for="row in rows"
        :key="row.option"
        class="popover-row"
        :class="{ off: !row.isAvailable, stacked: !row.isAvailable }"
      >
        <span class="popover-line">
          <input
            type="checkbox"
            :checked="store[row.option]"
            :disabled="!row.isAvailable"
            @change="store.setViewOption(row.option, isChecked($event.target))"
          />
          {{ $t(row.labelKey) }}
        </span>
        <span v-if="!row.isAvailable" class="popover-why">{{ $t(row.whyKey) }}</span>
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
