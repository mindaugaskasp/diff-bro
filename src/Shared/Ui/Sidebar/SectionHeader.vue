<script setup lang="ts">
// The title band at the top of a sidebar panel.
withDefaults(defineProps<{ title: string; count?: number | null }>(), { count: null })
const slots = defineSlots<{ title?: () => unknown; actions?: () => unknown }>()
</script>

<template>
  <div class="head section-head band band-row">
    <slot name="title">
      <span class="section-title">{{ title }}</span>
      <span v-if="count !== null" class="count-chip">{{ count }}</span>
    </slot>
    <span v-if="slots.actions" class="actions-slot"><slot name="actions" /></span>
  </div>
</template>

<style scoped src="./Styles/SectionHeader.css"></style>
