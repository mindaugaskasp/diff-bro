<script setup lang="ts">
import { ICONS } from './Icons/icons'

withDefaults(defineProps<{ name: string; title?: string }>(), { title: '' })
</script>

<template>
  <svg
    class="app-icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    :aria-hidden="title ? undefined : 'true'"
    :aria-label="title || undefined"
    :role="title ? 'img' : undefined"
  >
    <template v-for="(shape, index) in ICONS[name]" :key="index">
      <path
        v-if="shape.t === 'path'"
        :d="shape.d"
        :fill="shape.isSolid ? 'currentColor' : undefined"
        :stroke="shape.isSolid ? 'none' : undefined"
      />
      <rect
        v-else-if="shape.t === 'rect'"
        :x="shape.x"
        :y="shape.y"
        :width="shape.width"
        :height="shape.height"
        :rx="shape.rx"
      />
      <circle
        v-else-if="shape.t === 'circle'"
        :cx="shape.cx"
        :cy="shape.cy"
        :r="shape.r"
        :fill="shape.isSolid ? 'currentColor' : undefined"
        :stroke="shape.isSolid ? 'none' : undefined"
      />
      <line
        v-else-if="shape.t === 'line'"
        :x1="shape.x1"
        :y1="shape.y1"
        :x2="shape.x2"
        :y2="shape.y2"
      />
    </template>
  </svg>
</template>

<style scoped src="./Styles/AppIcon.css"></style>
