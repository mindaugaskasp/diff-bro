<script setup lang="ts">
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import type { SnippetRun } from './useSnippetRun'

defineProps<{ snippetRun: SnippetRun }>()
</script>

<template>
  <button
    v-if="snippetRun.isRunning.value"
    type="button"
    class="btn btn-sm btn-square"
    :aria-label="$t('runner.stop')"
    :data-tip="$t('runner.stop')"
    @click="snippetRun.stop()"
  >
    <AppIcon name="stop" />
  </button>
  <button
    v-else-if="snippetRun.canRun.value"
    type="button"
    class="btn btn-sm btn-square"
    :disabled="snippetRun.isSecret.value || !snippetRun.hasCode.value"
    :aria-label="$t('runner.run')"
    :data-tip="snippetRun.isSecret.value ? $t('runner.secretTip') : $t('runner.run')"
    @click="snippetRun.start()"
  >
    <AppIcon name="play" />
  </button>
</template>
