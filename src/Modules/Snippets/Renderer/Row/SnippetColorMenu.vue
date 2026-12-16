<script setup lang="ts">
import { type Directive, computed, ref } from 'vue'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import { clampMenu } from '../../../../Shared/Ui/Menu/clampMenu'
import { isSecret } from '../../Domain/Secret/isSecret'
import type { SnippetStore } from '../Library/SnippetStore'
import { useRowColorMenu } from './useRowColorMenu'

// A row's colour and its Secret mark, opened at the pointer.
const props = defineProps<{
  store: SnippetStore
  // The row it was opened on, and where.
  anchor: { readonly id: string; readonly x: number; readonly y: number }
}>()
const emit = defineEmits<{ close: [] }>()

const entry = computed(() => props.store.entries.find((kept) => kept.id === props.anchor.id))
const isSecretEntry = computed(() => isSecret(entry.value))

function close(): void {
  emit('close')
}
function pick(color: string | null): void {
  props.store.setSnippetColor(props.anchor.id, color)
  close()
}
function toggleSecret(): void {
  void props.store.setSnippetSecret(props.anchor.id, !isSecretEntry.value)
  close()
}

const menu = useRowColorMenu({
  current: () => entry.value?.color ?? null,
  onPick: pick,
  onSecret: toggleSecret,
  onClose: close
})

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
      :aria-label="$t('rowColor.menuLabel')"
      :style="where"
      @pointerdown.stop
      @contextmenu.stop.prevent
      @keydown="menu.onKeydown"
    >
      <div class="rcm-hd">{{ $t('rowColor.menuLabel') }}</div>
      <div class="rcm-row">
        <button
          v-for="(color, index) in menu.colors"
          :key="color.id"
          type="button"
          class="rcm-sw"
          role="menuitemradio"
          :class="{ hot: index === menu.cursor.value }"
          :style="{ '--snip-color': color.hex }"
          :aria-checked="entry?.color === color.id"
          :aria-label="$t(color.labelKey)"
          :data-tip="$t(color.labelKey)"
          :data-color="color.id"
          @click="menu.choose(color.id)"
          @mousemove="menu.point(index)"
        >
          <span class="rcm-dot"></span>
          <AppIcon v-if="entry?.color === color.id" class="rcm-tick" name="check" />
        </button>
        <button
          type="button"
          class="rcm-sw rcm-none"
          role="menuitemradio"
          :class="{ hot: menu.cursor.value === menu.clearIndex }"
          :aria-checked="!entry?.color"
          :aria-label="$t('rowColor.none')"
          :data-tip="$t('rowColor.none')"
          data-color="none"
          @click="pick(null)"
          @mousemove="menu.point(menu.clearIndex)"
        >
          <span class="rcm-dot"></span>
          <AppIcon v-if="!entry?.color" class="rcm-tick" name="check" />
        </button>
      </div>
      <div class="ctx-sep" role="separator"></div>
      <button
        type="button"
        class="ctx-item"
        role="menuitemcheckbox"
        :class="{ hot: menu.cursor.value === menu.secretIndex }"
        :aria-checked="isSecretEntry"
        :data-tip="$t('rowColor.secretTip')"
        @click="toggleSecret"
        @mousemove="menu.point(menu.secretIndex)"
      >
        <AppIcon name="lock" />
        <span class="ctx-label">{{ $t('rowColor.secret') }}</span>
        <AppIcon v-if="isSecretEntry" name="check" />
      </button>
    </div>
  </div>
</template>

<style scoped src="./Styles/SnippetColorMenu.css"></style>
