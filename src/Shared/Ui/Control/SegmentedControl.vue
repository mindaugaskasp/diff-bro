<script setup lang="ts" generic="TId extends string">
import AppIcon from '../Icons/AppIcon.vue'

const props = withDefaults(
  defineProps<{
    label?: string
    // With an icon, the glyph is drawn and the label becomes its name.
    options: readonly {
      readonly id: TId
      readonly label: string
      readonly icon?: string
      readonly badge?: string | number
      readonly badgeLabel?: string
    }[]
    // A dense toolbar row: pinned to --control-h-sm, not grown from its padding.
    isCompact?: boolean
    // The picked icon option also says its name.
    hasPickedName?: boolean
  }>(),
  { label: '', isCompact: false, hasPickedName: false }
)
const picked = defineModel<TId>('picked', { required: true })

type Segment = (typeof props.options)[number]

const isNamed = (option: Segment): boolean =>
  props.hasPickedName && option.icon !== undefined && picked.value === option.id
// A segment that spells its name needs no tooltip to repeat it.
const tipOf = (option: Segment): string | undefined =>
  option.icon === undefined || isNamed(option) ? undefined : option.label
</script>

<template>
  <div class="seg-field">
    <span v-if="label" class="seg-label">{{ label }}</span>
    <div class="seg" :class="{ compact: isCompact }" role="group" :aria-label="label || undefined">
      <button
        v-for="option in options"
        :key="option.id"
        type="button"
        class="seg-opt"
        :class="{ on: picked === option.id }"
        :aria-pressed="picked === option.id"
        :data-value="option.id"
        :aria-label="option.icon ? (option.badgeLabel ?? option.label) : undefined"
        :data-tip="tipOf(option)"
        @click="picked = option.id"
      >
        <AppIcon v-if="option.icon" :name="option.icon" />
        <template v-else>{{ option.label }}</template>
        <span v-if="isNamed(option)" class="seg-name">{{ option.label }}</span>
        <span v-if="option.badge" class="seg-badge"
          ><AppIcon name="sparkle" />{{ option.badge }}</span
        >
      </button>
    </div>
  </div>
</template>

<style scoped src="./Styles/SegmentedControl.css"></style>
