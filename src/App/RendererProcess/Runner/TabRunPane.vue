<script setup lang="ts">
import { zoomLabel } from '../../../Modules/Comparison/renderer'
import { RunPane, type useSnippetRun } from '../../../Modules/Runner/renderer'
import { useUiStore } from '../Window/useUiStore'

defineProps<{ tabKey: string; snippetRun: ReturnType<typeof useSnippetRun> }>()
const shell = useUiStore()
</script>

<template>
  <RunPane
    :tab-key="tabKey"
    :snippet-run="snippetRun"
    :zoom="shell.outputZoom"
    :zoom-label="zoomLabel(shell.outputZoom)"
    @zoom="shell.zoomOutput"
  />
</template>
