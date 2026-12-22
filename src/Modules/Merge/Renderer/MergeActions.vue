<script setup lang="ts">
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'

withDefaults(defineProps<{ remaining: number; isDisabled?: boolean }>(), { isDisabled: false })
defineEmits<{ step: [delta: number]; take: [choice: string]; all: [choice: string] }>()

const TAKES = [
  { choice: 'ours', labelKey: 'merge.takeOurs' },
  { choice: 'theirs', labelKey: 'merge.takeTheirs' },
  { choice: 'both', labelKey: 'merge.takeBoth' },
  { choice: 'neither', labelKey: 'merge.takeNeither' }
]
</script>

<template>
  <span class="merge-actions">
    <button
      class="btn btn-sm"
      :disabled="isDisabled"
      :data-tip="$t('merge.prevTip')"
      :aria-label="$t('merge.prevTip')"
      data-testid="merge-prev"
      @click="$emit('step', -1)"
    >
      <AppIcon name="chevron-up" />
    </button>
    <button
      class="btn btn-sm"
      :disabled="isDisabled"
      :data-tip="$t('merge.nextTip')"
      :aria-label="$t('merge.nextTip')"
      data-testid="merge-next"
      @click="$emit('step', 1)"
    >
      <AppIcon name="chevron-down" />
    </button>
    <span class="merge-count">{{ $t('merge.remaining', remaining) }}</span>
    <button
      v-for="taking in TAKES"
      :key="taking.choice"
      class="btn btn-sm"
      :disabled="isDisabled"
      :data-testid="`merge-take-${taking.choice}`"
      @click="$emit('take', taking.choice)"
    >
      {{ $t(taking.labelKey) }}
    </button>
    <span class="divider" />
    <button
      class="btn btn-sm"
      :disabled="isDisabled"
      data-testid="merge-all-ours"
      @click="$emit('all', 'ours')"
    >
      {{ $t('merge.allOurs') }}
    </button>
    <button
      class="btn btn-sm"
      :disabled="isDisabled"
      data-testid="merge-all-theirs"
      @click="$emit('all', 'theirs')"
    >
      {{ $t('merge.allTheirs') }}
    </button>
  </span>
</template>

<style scoped src="./Styles/MergeActions.css"></style>
