<script setup lang="ts">
// The title row at the top of a sidebar panel, as tall as its controls.
withDefaults(defineProps<{ title: string; count?: number | null }>(), { count: null })
const slots = defineSlots<{ title?: () => unknown; actions?: () => unknown }>()
</script>

<template>
  <div class="head section-head band">
    <slot name="title">
      <span class="section-title">{{ title }}</span>
      <span v-if="count !== null" class="count-chip">{{ count }}</span>
    </slot>
    <span v-if="slots.actions" class="actions-slot"><slot name="actions" /></span>
  </div>
</template>

<style scoped src="./Styles/SectionHeader.css"></style>
