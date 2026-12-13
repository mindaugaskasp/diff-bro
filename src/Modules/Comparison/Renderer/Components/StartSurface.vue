<script setup lang="ts">
// A blank comparison, drawn as a place to start rather than a tab of work.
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
    <div class="start-links" data-tour="start">
      <button type="button" class="start-link" @click="pickLeft">
        {{ $t('startSurface.twoFiles') }}
      </button>
      <button type="button" class="start-link" @click="store.togglePasteMode()">
        {{ $t('startSurface.pastedText') }}
      </button>
      <button type="button" class="start-link" @click="emit('newSnippet')">
        {{ $t('startSurface.newSnippet') }}
      </button>
    </div>
    <slot />
  </div>
</template>

<style scoped src="../Styles/StartSurface.css"></style>
