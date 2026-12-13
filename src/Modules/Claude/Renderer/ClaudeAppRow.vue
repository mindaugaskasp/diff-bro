<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import type { AppState } from './ClaudeStore'

const props = defineProps<{
  labelKey: string
  state: AppState
  isBusy?: boolean
  outcomeKey?: string
}>()
defineEmits<{ connect: [] }>()

const STATUS_KEYS: Readonly<Record<AppState['status'], string>> = {
  absent: 'claude.settings.statusAbsent',
  current: 'claude.settings.statusCurrent',
  stale: 'claude.settings.statusStale',
  unknown: 'claude.settings.statusUnknown'
}
const statusKey = computed(() =>
  props.state.isAvailable ? STATUS_KEYS[props.state.status] : 'claude.settings.notInstalled'
)
const isCurrent = computed(() => props.state.isAvailable && props.state.status === 'current')
const canConnect = computed(
  () => props.state.isAvailable && ['absent', 'stale'].includes(props.state.status)
)
</script>

<template>
  <div class="app-row">
    <span class="app-name">{{ $t(labelKey) }}</span>
    <span class="app-status" :class="{ ok: isCurrent }">
      <AppIcon v-if="isCurrent" name="check" />
      {{ $t(statusKey) }}
    </span>
    <button
      v-if="canConnect"
      type="button"
      class="btn btn-sm"
      :disabled="isBusy"
      @click="$emit('connect')"
    >
      {{
        $t(state.status === 'stale' ? 'claude.settings.updateApp' : 'claude.settings.connectApp')
      }}
    </button>
  </div>
  <p v-if="outcomeKey" class="app-result" role="status">{{ $t(outcomeKey) }}</p>
</template>

<style scoped src="./Styles/ClaudeSetup.css"></style>
