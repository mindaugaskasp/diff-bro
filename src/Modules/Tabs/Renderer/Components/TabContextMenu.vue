<script setup lang="ts">
import { onMounted, ref } from 'vue'
import type { TabMenuItem } from '../../Domain/Menu/tabMenuItems'

// The menu of a tab. It is drawn here and not by the system: a native
// menu is the one surface the themes could not reach.
defineProps<{
  place: { readonly x: number; readonly y: number }
  items: readonly TabMenuItem[]
  cursor: number
}>()
const emit = defineEmits<{
  pick: [action: string]
  close: []
  hover: [row: number]
  key: [pressed: KeyboardEvent]
}>()

// Focused as it opens so the arrow keys have somewhere to land. What is
// lit is the cursor and not the focus, so pointer and keys share one mark.
const panel = ref<HTMLElement | null>(null)
onMounted(() => panel.value?.focus())
</script>

<template>
  <div class="ctx-backdrop" @pointerdown="emit('close')" @contextmenu.prevent="emit('close')">
    <div
      ref="panel"
      class="ctx"
      role="menu"
      tabindex="-1"
      :aria-label="$t('tabContextMenu.tabActions')"
      :style="{ left: `${place.x}px`, top: `${place.y}px` }"
      @pointerdown.stop
      @contextmenu.stop.prevent
      @keydown="emit('key', $event)"
    >
      <template v-for="(item, row) in items">
        <div
          v-if="item.action === undefined"
          :key="`sep-${row}`"
          class="ctx-sep"
          role="separator"
        />
        <button
          v-else
          :key="item.action"
          type="button"
          class="ctx-item"
          role="menuitem"
          :class="{ hot: row === cursor, danger: item.action === 'close-all' }"
          :disabled="item.isEnabled !== true"
          @click="emit('pick', item.action)"
          @mousemove="emit('hover', row)"
        >
          {{ $t(item.labelKey ?? '') }}
        </button>
      </template>
    </div>
  </div>
</template>
