<script setup lang="ts">
import { useWindowTooltip } from './useWindowTooltip'

const props = defineProps<{ isCapturing: boolean }>()
const tip = useWindowTooltip(() => props.isCapturing)
const { text, style } = tip
</script>

<template>
  <!-- To body: inside the app tree a parent stacking context capped it, so it
       had a box and passed a visibility check while never being painted. -->
  <Teleport to="body">
    <div
      v-if="text && !isCapturing"
      :ref="(bubble) => tip.holdBubble(bubble)"
      class="tip-bubble"
      :style="style ?? {}"
      role="tooltip"
    >
      {{ text }}
    </div>
  </Teleport>
</template>

<style scoped src="./Styles/AppTooltip.css"></style>
