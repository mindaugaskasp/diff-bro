<script setup lang="ts">
import { computed } from 'vue'
import type { ScreenRect } from '../../Domain/CoachMark/ScreenRect'
import { pixels } from '../pixels'

const props = withDefaults(defineProps<{ rect: ScreenRect; isZone?: boolean }>(), {
  isZone: false
})
const OUTSET = 4
const style = computed(() => ({
  left: pixels(props.rect.x - OUTSET),
  top: pixels(props.rect.y - OUTSET),
  width: pixels(props.rect.w + OUTSET * 2),
  height: pixels(props.rect.h + OUTSET * 2)
}))
</script>

<template>
  <div class="target-ring" :class="{ zone: isZone }" :style="style" aria-hidden="true"></div>
</template>

<style scoped src="../Styles/TargetRing.css"></style>
