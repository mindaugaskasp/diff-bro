<script setup lang="ts">
import {
  DepsDiffViewer,
  DiagramDiffViewer,
  DiffViewer,
  FormatHintBanner,
  PaneLabels,
  StreamedDiffViewer,
  StructureDiffViewer
} from '../../../Modules/Comparison/renderer'
import { SpreadsheetDiffViewer } from '../../../Modules/Spreadsheet/renderer'
import { comparisonViewerDesk as viewerDesk } from './comparisonViewerDesk'
import { gridViewerDesk } from '../Spreadsheet/gridViewerDesk'
import { useDiffStore } from './useDiffStore'
import ReceivedSender from '../Vault/ReceivedSender.vue'

// The viewer a loaded comparison is read by. The text one stays mounted,
// hidden, while a snippet tab stands in front of it.
withDefaults(defineProps<{ kind: string; isShown?: boolean }>(), { isShown: true })
const store = useDiffStore()
</script>

<template>
  <template v-if="kind === 'text'">
    <FormatHintBanner v-if="isShown" :store="store" />
    <DiffViewer v-show="isShown" :desk="viewerDesk" :is-shown="isShown">
      <template #origin><ReceivedSender /></template>
    </DiffViewer>
  </template>
  <DiagramDiffViewer v-else-if="kind === 'diagram'" :desk="viewerDesk">
    <template #origin><ReceivedSender /></template>
  </DiagramDiffViewer>
  <DepsDiffViewer v-else-if="kind === 'deps'" :desk="viewerDesk">
    <template #origin><ReceivedSender /></template>
  </DepsDiffViewer>
  <StructureDiffViewer v-else-if="kind === 'tree'" :desk="viewerDesk">
    <template #origin><ReceivedSender /></template>
  </StructureDiffViewer>
  <StreamedDiffViewer v-else-if="kind === 'streamed'" :desk="viewerDesk">
    <template #origin><ReceivedSender /></template>
  </StreamedDiffViewer>
  <SpreadsheetDiffViewer v-else :desk="gridViewerDesk">
    <template #labels>
      <PaneLabels class="grid-labels" :store="store" />
    </template>
    <template #origin><ReceivedSender /></template>
  </SpreadsheetDiffViewer>
</template>
