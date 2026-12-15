<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import type { StreamSummary } from '../StreamedDiff/useStreamedDiff'

// The band that says this comparison is not the ordinary one. It states
// what a reader can observe, never the reasoning behind it.
const props = withDefaults(defineProps<{ summary?: StreamSummary | null; isLoading?: boolean }>(), {
  summary: null,
  isLoading: false
})

const cappedAt = computed(() =>
  props.summary?.isTruncated === true ? props.summary.maxLines.toLocaleString() : null
)
</script>

<template>
  <div class="stream-mark band">
    <AppIcon name="stream" class="mark-icon" />
    <span class="mark-title">{{ $t('streamedMarker.streamed') }}</span>
    <span class="mark-why">
      <template v-if="isLoading">{{ $t('streamedMarker.indexingBothFilesByLine') }}</template>
      <template v-else>{{ $t('streamedMarker.readFromDiskAsYou') }}</template>
    </span>
    <span v-if="cappedAt !== null" class="mark-capped">
      {{ $t('streamedMarker.onlyFirstLines', { n: cappedAt }) }}
    </span>
    <span class="mark-limits">{{ $t('streamedMarker.savingSharingAndPatchExport') }}</span>
  </div>
</template>

<style scoped src="../Styles/StreamedMarker.css"></style>
