<script setup lang="ts">
import { type WritableComputedRef, computed } from 'vue'
import { FILE_TYPE_LIMITS } from '../../Domain/Limit/fileTypeLimits'
import { NUMERIC_LIMITS } from '../../Domain/Limit/numericLimits'
import type { LimitName, SettingsStore } from '../SettingsStore'

const props = defineProps<{ store: SettingsStore }>()

type Entered = number | string

const SNIPPET = NUMERIC_LIMITS.maxSnippetSizeKb
const PICTURE = NUMERIC_LIMITS.maxExportHeightPx
const fileLimits = Object.entries(FILE_TYPE_LIMITS).map(([type, limit]) => ({
  type,
  limit,
  megabytes: computed<number, Entered>({
    get: () => props.store.fileSizeLimitMb(type),
    set: (entered): void => {
      props.store.setFileSizeLimitMb(type, entered)
    }
  })
}))
const limitOf = (name: LimitName): WritableComputedRef<number, Entered> =>
  computed<number, Entered>({
    get: () => props.store[name],
    set: (entered): void => {
      props.store.setLimit(name, entered)
    }
  })
const snippetKb = limitOf('maxSnippetSizeKb')
const pictureHeight = limitOf('maxExportHeightPx')
</script>

<template>
  <section class="limits">
    <h4>{{ $t('settingsLimits.limits') }}</h4>
    <label v-for="row in fileLimits" :key="row.type" class="row">
      <span>{{ $t('settingsLimits.maxFileMb', { kind: $t(row.limit.labelKey) }) }}</span>
      <input v-model.lazy="row.megabytes.value" type="number" min="1" :max="row.limit.cap" />
    </label>
    <label class="row">
      <span>{{ $t('settingsLimits.maxSnippetSizeKB') }}</span>
      <input v-model.lazy="snippetKb" type="number" :min="SNIPPET.min" :max="SNIPPET.max" />
    </label>
    <label class="row">
      <span>{{ $t('settingsLimits.maxDiffImageHeightPx') }}</span>
      <input
        v-model.lazy="pictureHeight"
        type="number"
        :min="PICTURE.min"
        :max="PICTURE.max"
        step="500"
      />
    </label>
    <p class="setting-note">
      {{ $t('settingsLimits.higherLimitsLetYouDiff') }}
    </p>
  </section>
</template>

<style scoped src="../Styles/SettingsDialog.css"></style>
