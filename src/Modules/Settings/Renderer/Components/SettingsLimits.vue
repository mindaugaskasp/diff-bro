<script setup lang="ts">
import { FILE_TYPE_LIMITS } from '../../Domain/Limit/fileTypeLimits'
import { NUMERIC_LIMITS } from '../../Domain/Limit/numericLimits'
import type { SettingsStore } from '../SettingsStore'

defineProps<{ store: SettingsStore }>()

const SNIPPET = NUMERIC_LIMITS.maxSnippetSizeKb
const PICTURE = NUMERIC_LIMITS.maxExportHeightPx
const enteredIn = (changed: Event): string =>
  changed.target instanceof HTMLInputElement ? changed.target.value : ''
</script>

<template>
  <section>
    <h4>{{ $t('settingsLimits.limits') }}</h4>
    <label v-for="(limit, type) in FILE_TYPE_LIMITS" :key="type" class="row">
      <span>{{ $t('settingsLimits.maxFileMb', { kind: $t(limit.labelKey) }) }}</span>
      <input
        type="number"
        min="1"
        :max="limit.cap"
        :value="store.fileSizeLimitMb(type)"
        @change="store.setFileSizeLimitMb(type, enteredIn($event))"
      />
    </label>
    <label class="row">
      <span>{{ $t('settingsLimits.maxSnippetSizeKB') }}</span>
      <input
        type="number"
        :min="SNIPPET.min"
        :max="SNIPPET.max"
        :value="store.maxSnippetSizeKb"
        @change="store.setLimit('maxSnippetSizeKb', enteredIn($event))"
      />
    </label>
    <label class="row">
      <span>{{ $t('settingsLimits.maxDiffImageHeightPx') }}</span>
      <input
        type="number"
        :min="PICTURE.min"
        :max="PICTURE.max"
        step="500"
        :value="store.maxExportHeightPx"
        @change="store.setLimit('maxExportHeightPx', enteredIn($event))"
      />
    </label>
    <p class="hint">
      {{ $t('settingsLimits.higherLimitsLetYouDiff') }}
    </p>
  </section>
</template>

<style scoped src="../Styles/SettingsDialog.css"></style>
