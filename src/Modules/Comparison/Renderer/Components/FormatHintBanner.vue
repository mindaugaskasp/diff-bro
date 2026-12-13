<script setup lang="ts">
import { computed } from 'vue'
import type { ComparisonStore } from '../ComparisonStore/ComparisonStore'

// One banner for both sides: what could be formatted, or why it cannot.
const props = defineProps<{ store: ComparisonStore }>()
const banner = computed(() => props.store.formatBanner())
</script>

<template>
  <div v-if="banner" class="hint" :class="{ invalid: banner.isInvalid }">
    <span class="msg">{{ banner.message }}</span>
    <div class="actions">
      <button v-if="banner.canFormatBoth" class="format" @click="store.formatBoth()">
        {{ $t('formatHintBanner.formatBoth') }}
      </button>
      <button
        v-else-if="banner.formatSide"
        class="format"
        @click="store.formatSide(banner.formatSide)"
      >
        {{ banner.formatLabel }}
      </button>
      <button class="dismiss" @click="store.dismissFormatHints(banner.dismissSides)">
        {{ $t('formatHintBanner.dismiss') }}
      </button>
    </div>
  </div>
</template>

<style scoped src="../Styles/FormatHintBanner.css"></style>
