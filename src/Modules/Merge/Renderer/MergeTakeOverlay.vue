<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import type { TakeButton } from '../Domain/Pane/takeButtons'

// One button for each region a side holds, on the pane's inner edge: against
// the result it moves text into.
const props = defineProps<{ side: 'ours' | 'theirs'; buttons: readonly TakeButton[] }>()
defineEmits<{ take: [index: number] }>()

const isOurs = computed(() => props.side === 'ours')
const tipKey = computed(() => (isOurs.value ? 'merge.takeOursTip' : 'merge.takeTheirsTip'))
const icon = computed(() => (isOurs.value ? 'chevron-right' : 'chevron-left'))
</script>

<template>
  <div class="merge-takes" :class="side" aria-hidden="false">
    <button
      v-for="button in buttons"
      :key="button.index"
      class="merge-take-btn"
      :class="{ dim: button.isDim }"
      :style="{ top: `${button.top}px` }"
      :data-tip="$t(tipKey)"
      :aria-label="$t(tipKey)"
      :data-testid="`merge-take-${side}-${button.index}`"
      @click="$emit('take', button.index)"
    >
      <AppIcon :name="icon" />
    </button>
  </div>
</template>

<style scoped src="./Styles/MergeTakeOverlay.css"></style>
