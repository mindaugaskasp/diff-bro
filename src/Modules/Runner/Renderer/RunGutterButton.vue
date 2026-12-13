<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import { runButtonLabel } from '../Domain/Report/runButtonLabel'
import type { GutterSpot } from './gutterSpot'

const props = defineProps<{ spot?: GutterSpot | null }>()
defineEmits<{ run: []; enter: []; leave: [] }>()

const label = computed(() => (props.spot ? runButtonLabel(props.spot) : null))
</script>

<template>
  <button
    v-if="spot && label"
    type="button"
    class="run-gutter"
    :style="{
      top: `${spot.top}px`,
      left: `${spot.left}px`,
      width: `${spot.width}px`,
      height: `${spot.height}px`
    }"
    :aria-label="$t(label.key, label.params ?? {})"
    :data-tip="$t(label.key, label.params ?? {})"
    @mouseenter="$emit('enter')"
    @mouseleave="$emit('leave')"
    @click="$emit('run')"
  >
    <AppIcon name="play" />
  </button>
</template>

<style scoped src="./Styles/RunGutterButton.css"></style>
