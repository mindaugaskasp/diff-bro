<script setup lang="ts">
import { computed, ref } from 'vue'
import { coachPlacement } from '../../Domain/CoachMark/coachPlacement'
import { COACH_WIDTH } from '../../Domain/CoachMark/coachWidth'
import type { ScreenRect } from '../../Domain/CoachMark/ScreenRect'
import { heightOf } from '../heightOf'
import { pixels } from '../pixels'
import type { TourStep } from '../../Domain/Tour/TourStep'

const props = defineProps<{
  step: TourStep
  labelKey: string
  stepNumber: number
  stepCount: number
  rect: ScreenRect
  keys: readonly string[]
}>()
defineEmits<{ skip: []; action: [] }>()

const root = ref<HTMLElement | null>(null)
const EXPECTED_HEIGHT = 140
const place = computed(() =>
  coachPlacement({
    rect: props.rect,
    side: props.step.side,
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
  place.value.pointer === 'up'
    ? { left: pixels(place.value.offset) }
    : { top: pixels(place.value.offset) }
)
const placeholderOf = (token: string): string => `{{${token}}}`
</script>

<template>
  <div
    ref="root"
    class="coach-mark"
    :class="`points-${place.pointer}`"
    :style="style"
    role="status"
    aria-live="polite"
  >
    <span
      v-if="place.pointer !== 'none'"
      class="cm-pointer"
      :style="pointerStyle"
      aria-hidden="true"
    ></span>
    <div class="cm-head">
      <p class="cm-label">{{ $t(labelKey, { step: stepNumber, count: stepCount }) }}</p>
      <button type="button" class="btn btn-sm btn-ghost cm-skip" @click="$emit('skip')">
        {{ $t('onboarding.skip') }}
      </button>
    </div>
    <p class="cm-title">{{ $t(step.titleKey) }}</p>
    <i18n-t :keypath="step.bodyKey ?? ''" tag="p" class="cm-body">
      <template #keys>
        <span class="cm-keys">
          <kbd v-for="key in keys" :key="key" class="ql-kbd">{{ key }}</kbd>
        </span>
      </template>
      <template v-for="token in step.tokens ?? []" #[token] :key="token">
        <kbd class="ql-kbd cm-token">{{ placeholderOf(token) }}</kbd>
      </template>
      <template v-if="step.nameKey" #name>
        <strong class="cm-name">{{ $t(step.nameKey) }}</strong>
      </template>
    </i18n-t>
    <p v-if="step.actionKey" class="cm-actions">
      <button type="button" class="link-btn cm-link" @click="$emit('action')">
        {{ $t(step.actionKey) }}
      </button>
    </p>
  </div>
</template>

<style scoped src="../Styles/CoachMark.css"></style>
