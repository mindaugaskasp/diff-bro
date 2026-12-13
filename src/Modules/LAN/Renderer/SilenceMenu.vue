<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import { SILENCE_ROWS } from '../Domain/Notification/silenceRows'
import type { LanStore } from './LanStore'

const props = defineProps<{ store: LanStore }>()
const emit = defineEmits<{ open: [isOpen: boolean] }>()

const TIMED = SILENCE_ROWS.filter((row) => row.choice !== 'forever')
const HOUR_LABEL = 'lan.silence.choice.60'
const trigger = ref<HTMLElement | null>(null)
const menu = ref<HTMLElement | null>(null)
const place = ref<{ left: number; top: number } | null>(null)
watch(place, (shown) => {
  emit('open', shown !== null)
})

async function toggle(): Promise<void> {
  if (place.value || !trigger.value) {
    place.value = null
    return
  }
  const box = trigger.value.getBoundingClientRect()
  place.value = { left: box.left, top: box.bottom + 4 }
  await nextTick()
  menu.value?.querySelector('button')?.focus()
}

function pick(choice: number | string): void {
  place.value = null
  void props.store.silence(choice)
}
</script>

<template>
  <span class="silence">
    <span class="silence-label">{{ $t('lan.silence.label') }}</span>
    <button
      ref="trigger"
      type="button"
      class="btn btn-sm"
      aria-haspopup="menu"
      :aria-expanded="!!place"
      @click="toggle"
    >
      {{ $t(HOUR_LABEL) }}
      <AppIcon name="chevron-down" />
    </button>
  </span>
  <Teleport to="body">
    <div v-if="place" class="ctx-backdrop" @pointerdown="place = null">
      <div
        ref="menu"
        class="ctx"
        role="menu"
        tabindex="-1"
        :aria-label="$t('lan.silence.label')"
        :style="{ left: `${place.left}px`, top: `${place.top}px` }"
        @pointerdown.stop
        @keydown.esc.stop="place = null"
      >
        <button
          v-for="row in TIMED"
          :key="row.choice"
          type="button"
          class="ctx-item"
          role="menuitem"
          @click="pick(row.choice)"
        >
          <span class="ctx-label">{{ $t(row.labelKey) }}</span>
        </button>
        <div class="ctx-sep" role="separator" />
        <button type="button" class="ctx-item forever" role="menuitem" @click="pick('forever')">
          <span class="ctx-label">{{ $t('lan.silence.choice.forever') }}</span>
          <span class="forever-why">{{ $t('lan.silence.foreverWhy') }}</span>
        </button>
      </div>
    </div>
  </Teleport>
</template>

<style scoped src="./Styles/SilenceMenu.css"></style>
