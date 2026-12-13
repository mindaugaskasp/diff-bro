<script setup lang="ts">
import { computed, ref } from 'vue'
import { coachPlacement } from '../../Domain/coachPlacement'
import { COACH_WIDTH } from '../../Domain/coachWidth'
import type { ScreenRect } from '../../Domain/ScreenRect'
import type { Tip } from '../../Domain/Tip'
import { heightOf } from '../heightOf'
import { pixels } from '../pixels'
import TargetRing from './TargetRing.vue'

const props = defineProps<{ tipId: string; show: NonNullable<Tip['show']>; rect: ScreenRect }>()

const root = ref<HTMLElement | null>(null)
const EXPECTED_HEIGHT = 44
const place = computed(() =>
  coachPlacement({
    rect: props.rect,
    side: props.show.side,
    height: heightOf(root.value, EXPECTED_HEIGHT),
    stage: { w: window.innerWidth, h: window.innerHeight }
  })
)
const style = computed(() => ({
  left: pixels(place.value.left),
  top: pixels(place.value.top),
  width: pixels(COACH_WIDTH)
}))
const pointerStyle = computed(() =>
  place.value.pointer === 'left'
    ? { top: pixels(place.value.offset) }
    : { left: pixels(place.value.offset) }
)
</script>

<template>
  <TargetRing :rect="rect" />
  <div
    ref="root"
    class="tip-note"
    :class="`points-${place.pointer}`"
    :style="style"
    role="status"
    :data-tip-note="tipId"
  >
    <span class="tn-pointer" :style="pointerStyle" aria-hidden="true"></span>
    <p class="tn-text">{{ $t(show.noteKey) }}</p>
  </div>
</template>

<style scoped src="../Styles/TipShowMe.css"></style>
