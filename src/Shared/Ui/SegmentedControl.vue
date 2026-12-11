<script setup lang="ts">
import AppIcon from './AppIcon.vue'

// One choice. With an icon, the glyph is drawn and the label becomes its name.
interface SegmentOption {
  readonly id: string
  readonly label: string
  readonly icon?: string
  readonly badge?: string | number
  readonly badgeLabel?: string
}

withDefaults(
  defineProps<{
    label?: string
    options: readonly SegmentOption[]
    // A dense toolbar row: pinned to --control-h-sm, not grown from its padding.
    isCompact?: boolean
  }>(),
  { label: '', isCompact: false }
)
const picked = defineModel<string>('picked', { required: true })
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
        :data-tip="option.icon ? option.label : undefined"
        @click="picked = option.id"
      >
        <AppIcon v-if="option.icon" :name="option.icon" />
        <template v-else>{{ option.label }}</template>
        <span v-if="option.badge" class="seg-badge"
          ><AppIcon name="sparkle" />{{ option.badge }}</span
        >
      </button>
    </div>
  </div>
</template>

<style scoped src="./Styles/SegmentedControl.css"></style>
