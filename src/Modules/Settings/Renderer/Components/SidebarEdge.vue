<script setup lang="ts">
// The seam of the open sidebar: dragged, it resizes. Showing and hiding is the top bar's.
const emit = defineEmits<{ resize: [pressed: PointerEvent] }>()
</script>

<template>
  <div
    class="usb-grip edge-grip"
    role="separator"
    aria-orientation="vertical"
    :aria-label="$t('savedDiffs.dragToWidenTheSidebar')"
    @pointerdown="emit('resize', $event)"
  ></div>
</template>

<style scoped src="../Styles/SidebarEdge.css"></style>
