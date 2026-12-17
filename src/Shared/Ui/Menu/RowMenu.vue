<script setup lang="ts">
import { type Directive, ref } from 'vue'
import AppIcon from '../Icons/AppIcon.vue'
import { clampMenu } from './clampMenu'
import type { RowMenuEntry } from './RowMenuEntry'
import { useRowMenu } from './useRowMenu'

const props = defineProps<{
  label: string
  anchor: { readonly x: number; readonly y: number }
  entries: readonly RowMenuEntry[]
}>()
const emit = defineEmits<{ pick: [action: string]; close: [] }>()

function close(): void {
  emit('close')
}
function pick(action: string): void {
  emit('pick', action)
  close()
}

const menu = useRowMenu({ entries: () => props.entries, onPick: pick, onClose: close })

const where = ref({ left: `${props.anchor.x.toString()}px`, top: `${props.anchor.y.toString()}px` })
function placeAtAnchor(panel: HTMLElement): void {
  panel.focus()
  const box = panel.getBoundingClientRect()
  const spot = clampMenu({
    x: props.anchor.x,
    y: props.anchor.y,
    menu: { w: box.width, h: box.height },
    view: { w: window.innerWidth, h: window.innerHeight }
  })
  where.value = { left: `${spot.x.toString()}px`, top: `${spot.y.toString()}px` }
}
const vPlaced: Directive<HTMLElement> = { mounted: placeAtAnchor }
</script>

<template>
  <div class="rcm-backdrop" @pointerdown="close" @contextmenu.prevent="close">
    <div
      v-placed
      class="rcm"
      role="menu"
      tabindex="-1"
      :aria-label="label"
      :style="where"
      @pointerdown.stop
      @contextmenu.stop.prevent
      @keydown="menu.onKeydown"
    >
      <template v-for="({ entry, start }, place) in menu.placed.value" :key="place">
        <div v-if="entry.kind === 'separator'" class="ctx-sep" role="separator"></div>
        <template v-else-if="entry.kind === 'swatches'">
          <div class="rcm-hd">{{ entry.label }}</div>
          <div class="rcm-row">
            <button
              v-for="(choice, index) in entry.choices"
              :key="choice.id"
              type="button"
              class="rcm-sw"
              role="menuitemradio"
              :class="{
                hot: menu.cursor.value === start + index,
                'rcm-none': choice.hex === null
              }"
              :style="choice.hex === null ? null : { '--snip-color': choice.hex }"
              :aria-checked="choice.isChecked"
              :aria-label="choice.label"
              :data-tip="choice.label"
              :data-color="choice.id"
              @click="pick(`${entry.action}:${choice.id}`)"
              @mousemove="menu.point(start + index)"
            >
              <span class="rcm-dot"></span>
              <AppIcon v-if="choice.isChecked" class="rcm-tick" name="check" />
            </button>
          </div>
        </template>
        <button
          v-else
          type="button"
          class="ctx-item"
          :role="entry.isChecked === undefined ? 'menuitem' : 'menuitemcheckbox'"
          :class="{ hot: menu.cursor.value === start, 'rcm-danger': entry.isDanger }"
          :aria-checked="entry.isChecked"
          :disabled="entry.isDisabled"
          :data-tip="entry.tip"
          :data-action="entry.action"
          @click="pick(entry.action)"
          @mousemove="menu.point(start)"
        >
          <AppIcon :name="entry.icon" />
          <span class="ctx-label">{{ entry.label }}</span>
          <AppIcon v-if="entry.isChecked" name="check" />
        </button>
      </template>
    </div>
  </div>
</template>

<style scoped src="./Styles/RowMenu.css"></style>
