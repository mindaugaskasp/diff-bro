<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import type { Row } from './ConflictsStore'

const props = withDefaults(defineProps<{ row: Row; isSelected?: boolean; isBusy?: boolean }>(), {
  isSelected: false,
  isBusy: false
})
defineEmits<{ pick: []; take: [side: string] }>()

const ICONS = { open: 'git-merge', done: 'check', blocked: 'binary' }

const icon = computed(() => ICONS[props.row.state])
const isAnswerable = computed(() => props.row.state !== 'done')
</script>

<template>
  <div
    class="cf-row"
    :class="[row.state, { selected: isSelected }]"
    role="option"
    :aria-selected="isSelected"
    :data-testid="`conflict-row-${row.name}`"
    @click="$emit('pick')"
  >
    <i class="cf-stripe" aria-hidden="true"></i>
    <AppIcon :name="icon" class="cf-icon" />
    <span class="cf-name">{{ row.name }}</span>
    <span class="cf-dir">{{ row.dir || $t('merge.repoRoot') }}</span>
    <span class="cf-state">
      <template v-if="row.state === 'done'">{{ $t('merge.rowResolved') }}</template>
      <template v-else-if="row.state === 'blocked'">{{ $t('merge.rowBlocked') }}</template>
      <template v-else>{{ $t('merge.rowConflicts', row.tally) }}</template>
    </span>
    <span v-if="isAnswerable" class="cf-take">
      <button
        class="btn btn-sm"
        :disabled="isBusy"
        :data-testid="`conflict-ours-${row.name}`"
        @click.stop="$emit('take', 'ours')"
      >
        {{ $t('merge.takeOurs') }}
      </button>
      <button
        class="btn btn-sm"
        :disabled="isBusy"
        :data-testid="`conflict-theirs-${row.name}`"
        @click.stop="$emit('take', 'theirs')"
      >
        {{ $t('merge.takeTheirs') }}
      </button>
    </span>
  </div>
</template>

<style scoped src="./Styles/ConflictRow.css"></style>
