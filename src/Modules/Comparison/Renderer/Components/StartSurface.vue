<script setup lang="ts">
// A blank comparison, drawn as a place to start rather than a tab of work.
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import type { ComparisonStore } from '../ComparisonStore/ComparisonStore'

const props = defineProps<{ store: ComparisonStore }>()
const emit = defineEmits<{ newSnippet: [] }>()
defineSlots<{ default?: () => unknown }>()

const pickLeft = (): void => void props.store.pick('left')
</script>

<template>
  <div class="start-surface">
    <div class="start-head">
      <h2>{{ $t('startSurface.title') }}</h2>
      <p class="meta">{{ $t('startSurface.subtitle') }}</p>
    </div>
    <div class="start-tiles" data-tour="start">
      <button type="button" class="tile" @click="pickLeft">
        <span class="glyph-well" data-hue="diff"><AppIcon name="diff" /></span>
        <span class="row-2-name">{{ $t('startSurface.twoFiles') }}</span>
      </button>
      <button type="button" class="tile" @click="store.togglePasteMode()">
        <span class="glyph-well" data-hue="diff"><AppIcon name="clipboard" /></span>
        <span class="row-2-name">{{ $t('startSurface.pastedText') }}</span>
      </button>
      <button type="button" class="tile" @click="emit('newSnippet')">
        <span class="glyph-well" data-hue="snippet"><AppIcon name="code" /></span>
        <span class="row-2-name">{{ $t('startSurface.newSnippet') }}</span>
      </button>
    </div>
    <slot />
  </div>
</template>

<style scoped src="../Styles/StartSurface.css"></style>
