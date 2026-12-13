<script setup lang="ts">
import { computed } from 'vue'
import { identiconCells } from '../Domain/PublicKey/identiconCells'

const props = withDefaults(defineProps<{ fingerprint?: string }>(), { fingerprint: '' })
const cells = computed(() => identiconCells(props.fingerprint))
</script>

<template>
  <span class="identicon glyph-well" data-hue="secure" aria-hidden="true">
    <span v-for="(isOn, index) in cells" :key="index" :class="{ on: isOn }"></span>
  </span>
</template>

<style scoped src="./Styles/KeyIdenticon.css"></style>
