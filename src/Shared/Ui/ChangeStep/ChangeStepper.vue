<script setup lang="ts">
import AppIcon from '../Icons/AppIcon.vue'

// Ends a status band: its own margin is what puts it there.
defineProps<{ place: number; total: number }>()
const emit = defineEmits<{ step: [delta: 1 | -1] }>()
</script>

<template>
  <span v-if="total > 0" class="change-steps">
    <button
      class="btn btn-square change-step"
      :data-tip="$t('diffViewer.previousChange')"
      :aria-label="$t('diffViewer.previousChange')"
      @click="emit('step', -1)"
    >
      <AppIcon name="chevron-up" />
    </button>
    <span class="change-place">{{ $t('diffViewer.changePlace', { n: place, total }) }}</span>
    <button
      class="btn btn-square change-step"
      :data-tip="$t('diffViewer.nextChange')"
      :aria-label="$t('diffViewer.nextChange')"
      @click="emit('step', 1)"
    >
      <AppIcon name="chevron-down" />
    </button>
  </span>
</template>

<style scoped src="./Styles/ChangeStepper.css"></style>
