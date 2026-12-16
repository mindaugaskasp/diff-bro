<script setup lang="ts">
import { nextTick, ref } from 'vue'
import AppIcon from '../Icons/AppIcon.vue'
import type { MenuAction } from './MenuAction'

const MENU_WIDTH = 232

withDefaults(
  defineProps<{
    label: string
    items: readonly MenuAction[]
    triggerClass?: string
    icon?: string
    isDisabled?: boolean
  }>(),
  {
    triggerClass: 'row-btn',
    icon: 'more-horizontal',
    isDisabled: false
  }
)
const emit = defineEmits<{ pick: [action: string] }>()
defineOptions({ inheritAttrs: false })

const trigger = ref<HTMLElement | null>(null)
const menu = ref<HTMLElement | null>(null)
const openAt = ref<{ x: number; y: number } | null>(null)

const close = (): void => {
  openAt.value = null
}
// Opened under its trigger, the first choice that can be taken in focus.
async function toggle(): Promise<void> {
  if (openAt.value || !trigger.value) {
    close()
    return
  }
  const box = trigger.value.getBoundingClientRect()
  openAt.value = { x: Math.max(8, box.right - MENU_WIDTH), y: box.bottom + 4 }
  await nextTick()
  const firstEnabled = menu.value?.querySelector<HTMLElement>('button:not(:disabled)')
  ;(firstEnabled ?? menu.value)?.focus()
}
const pick = (action: string): void => {
  close()
  emit('pick', action)
}
</script>

<template>
  <button
    ref="trigger"
    v-bind="$attrs"
    type="button"
    :class="triggerClass"
    aria-haspopup="menu"
    :aria-expanded="openAt !== null"
    :disabled="isDisabled"
    :data-tip="label"
    :aria-label="label"
    @click="toggle"
  >
    <AppIcon :name="icon" />
  </button>
  <Teleport to="body">
    <div v-if="openAt" class="ctx-backdrop" @pointerdown="close">
      <div
        ref="menu"
        class="ctx"
        role="menu"
        tabindex="-1"
        :aria-label="label"
        :style="{ left: `${openAt.x}px`, top: `${openAt.y}px` }"
        @pointerdown.stop
        @keydown.esc.stop="close"
      >
        <button
          v-for="choice in items"
          :key="choice.action"
          type="button"
          class="ctx-item"
          role="menuitem"
          :disabled="choice.disabled"
          @click="pick(choice.action)"
        >
          <AppIcon :name="choice.icon" />
          <span class="ctx-label">{{ choice.label }}</span>
          <span v-if="choice.keys" class="ctx-keys">{{ choice.keys }}</span>
        </button>
      </div>
    </div>
  </Teleport>
</template>
