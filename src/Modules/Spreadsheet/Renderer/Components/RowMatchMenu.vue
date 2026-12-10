<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../../../../Shared/Ui/AppIcon.vue'
import { usePopover } from '../../../../Shared/Ui/usePopover'
import { columnName } from '../../Domain/columnName'
import type { AlignedColumn, PairedColumn } from '../../Domain/SheetDiff'

// Which columns name a row. Naming them pairs rows across the whole sheet, which
// pairing by contents cannot do once an export is re-sorted.
const props = withDefaults(
  defineProps<{
    columns: readonly AlignedColumn[]
    keyColumns: readonly number[]
    duplicateKeys?: number
  }>(),
  { duplicateKeys: 0 }
)
const emit = defineEmits<{ toggle: [index: number]; clear: [] }>()

const { open, toggle, close, onKeydown, backdrop } = usePopover()

const isPaired = (column: AlignedColumn): column is PairedColumn =>
  column.left !== null && column.right !== null

// Only a column both sides have can name a row on both sides.
const choices = computed(() =>
  props.columns.flatMap((column, index) =>
    isPaired(column) ? [{ index, label: column.name || columnName(column.left) }] : []
  )
)

defineExpose({ close })
</script>

<template>
  <span class="anchor" @keydown="onKeydown">
    <button
      class="btn btn-sm"
      :class="{ active: open }"
      :aria-expanded="open"
      aria-haspopup="true"
      data-testid="row-match"
      :data-tip="$t('rowMatchMenu.tip')"
      @click="toggle"
    >
      <AppIcon name="fingerprint" />
      {{ $t('rowMatchMenu.matchRows') }}
      <span v-if="keyColumns.length" class="btn-count">{{ keyColumns.length }}</span>
      <AppIcon name="chevron-down" />
    </button>
    <div v-if="open" class="popover" role="group" :aria-label="$t('rowMatchMenu.matchRows')">
      <p class="popover-why lead">
        {{ keyColumns.length ? $t('rowMatchMenu.byKey') : $t('rowMatchMenu.byWholeRow') }}
      </p>
      <div class="key-list">
        <label v-for="choice in choices" :key="choice.index" class="popover-row">
          <input
            type="checkbox"
            :checked="keyColumns.includes(choice.index)"
            @change="emit('toggle', choice.index)"
          />
          {{ choice.label }}
        </label>
      </div>
      <p v-if="duplicateKeys" class="popover-why">
        {{ $t('rowMatchMenu.duplicates', duplicateKeys) }}
      </p>
      <button
        v-if="keyColumns.length"
        type="button"
        class="popover-row clear"
        @click="emit('clear')"
      >
        {{ $t('rowMatchMenu.useAuto') }}
      </button>
    </div>
  </span>
  <!-- A sibling of the anchor, not teleported to body: `.content` isolates its
       stacking context, so a body-level backdrop would swallow the panel's clicks. -->
  <div
    v-if="open"
    class="popover-backdrop"
    @pointerdown="backdrop.onPointerDown"
    @click="backdrop.onClick"
  />
</template>

<style scoped src="../Styles/RowMatchMenu.css"></style>
