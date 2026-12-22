<script setup lang="ts">
import type { LockDiff } from '../../Domain/Lockfile/LockDiff'

defineProps<{ moved: LockDiff }>()
</script>

<template>
  <div class="status-band">
    <span>
      {{ $t('depsDiffViewer.changed') }}
      <span class="add">{{ $t('count.added', moved.stats.added) }}</span> ·
      <span class="del">{{ $t('count.removed', moved.stats.removed) }}</span> ·
      <span class="chg">{{ $t('depsDiffViewer.countBumped', moved.stats.bumped) }}</span>
    </span>
    <span v-if="moved.stats.downgraded" class="del">
      {{ $t('depsDiffViewer.countDowngraded', moved.stats.downgraded) }}
    </span>
    <span v-if="moved.hasDirectSplit">
      {{ $t('depsDiffViewer.askedFor') }}
      <span class="chg">{{ moved.directCount }}</span>
    </span>
    <slot name="origin" />
    <span class="band-end">
      <span>{{ $t('count.packages', moved.rows.length) }}</span>
    </span>
  </div>
</template>
