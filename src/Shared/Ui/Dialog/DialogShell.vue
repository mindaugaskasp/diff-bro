<script setup lang="ts">
// The shell every modal shares: backdrop, header, action row, Escape and a focus trap.
import { type StyleValue, computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { presentOf } from '../../Kernel/presentOf'
import AppIcon from '../Icons/AppIcon.vue'
import { OPEN_DIALOG_COUNT } from './openDialogCount'
import type { DialogSize } from './resizeCentered'
import { RESIZE_GRIPS } from './resizeGrips'
import { takeFocus } from './takeFocus'
import { trapTab } from './trapTab'
import { useBackdropClose } from './useBackdropClose'
import { useDialogResize } from './useDialogResize'

const props = withDefaults(
  defineProps<{
    title: string
    // The panel is this component's, so a dialog sizes itself with this prop.
    width?: string | null
    isClosable?: boolean
    // A data-tour name for the panel, so the tour can stroke a dialog it is
    // explaining. The backdrop takes fallthrough attributes, which would anchor
    // the whole screen.
    tour?: string | null
    // False for a dialog that holds unsaved input.
    shouldCloseOnEscape?: boolean
    // A press that began in the panel never closes it.
    shouldCloseOnBackdrop?: boolean
    // Drag-resizable from any edge or corner.
    isResizable?: boolean
    // Fills the window and hides the handles. Only a resizable dialog can be.
    isMaximized?: boolean
    minSize?: DialogSize
    initialSize?: DialogSize | null
  }>(),
  {
    width: null,
    isClosable: true,
    tour: null,
    shouldCloseOnEscape: true,
    shouldCloseOnBackdrop: false,
    isResizable: false,
    isMaximized: false,
    minSize: () => ({ width: 320, height: 240 }),
    initialSize: null
  }
)
const emit = defineEmits<{ close: []; resize: [size: DialogSize] }>()

const panel = ref<HTMLElement | null>(null)
const isFilling = computed(() => props.isResizable && props.isMaximized)

const { style: resizeStyle, beginResize } = useDialogResize({
  panel,
  width: props.width,
  initial: props.initialSize,
  min: props.minSize,
  isMaximized: () => isFilling.value,
  onResize: (size) => {
    emit('resize', size)
  }
})

const { onPointerDown: onBackdropDown, onClick: onBackdropClick } = useBackdropClose(() => {
  emit('close')
})

const panelStyle = computed<StyleValue>(() => {
  if (props.isResizable) return resizeStyle.value
  return props.width === null ? undefined : { width: props.width }
})
const grips = computed(() => (props.isResizable && !isFilling.value ? RESIZE_GRIPS : []))

function onKeydown(pressed: KeyboardEvent): void {
  if (pressed.key === 'Escape' && props.shouldCloseOnEscape) {
    pressed.stopPropagation()
    emit('close')
  } else if (pressed.key === 'Tab' && panel.value) {
    trapTab(pressed, panel.value)
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown, true)
  OPEN_DIALOG_COUNT.value += 1
  takeFocus(presentOf(panel.value, 'the dialog panel'))
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown, true)
  OPEN_DIALOG_COUNT.value = Math.max(0, OPEN_DIALOG_COUNT.value - 1)
})
</script>

<template>
  <div
    class="dialog-backdrop"
    @pointerdown="shouldCloseOnBackdrop && onBackdropDown($event)"
    @click="shouldCloseOnBackdrop && onBackdropClick($event)"
  >
    <div
      ref="panel"
      class="dialog"
      :class="{ 'dialog--resizable': isResizable }"
      :data-tour="tour ?? undefined"
      :style="panelStyle"
      role="dialog"
      aria-modal="true"
      tabindex="-1"
      :aria-label="title"
    >
      <div class="dialog-header">
        <h3>{{ title }}</h3>
        <button
          v-if="isClosable"
          type="button"
          class="dialog-close"
          :aria-label="$t('common.close')"
          :data-tip="$t('common.close')"
          @click="emit('close')"
        >
          <AppIcon name="x" />
        </button>
      </div>
      <div class="dialog-body"><slot /></div>
      <div v-if="$slots['actions']" class="dialog-actions">
        <slot name="actions" />
      </div>
      <!-- Invisible edge/corner drag zones. -->
      <span
        v-for="h in grips"
        :key="h"
        class="dlg-resize"
        :class="h"
        @pointerdown="beginResize(h, $event)"
      />
    </div>
  </div>
</template>
