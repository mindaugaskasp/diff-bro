<script setup lang="ts">
import { ref } from 'vue'
import { useMatrixRain } from './useMatrixRain'

const props = withDefaults(defineProps<{ isFilling?: boolean }>(), { isFilling: false })
const canvas = ref<HTMLCanvasElement | null>(null)
useMatrixRain(canvas, { fill: props.isFilling })
</script>

<template>
  <canvas ref="canvas" class="matrix-rain" :class="{ fill: isFilling }" aria-hidden="true"></canvas>
</template>

<style scoped src="./Styles/MatrixRain.css"></style>
