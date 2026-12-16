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

// The viewer a loaded comparison is read by. The text one stays mounted,
// hidden, while a snippet tab stands in front of it.
withDefaults(defineProps<{ kind: string; isShown?: boolean }>(), { isShown: true })
const store = useDiffStore()
</script>

<template>
  <template v-if="kind === 'text'">
    <FormatHintBanner v-if="isShown" :store="store" />
    <DiffViewer v-show="isShown" :desk="viewerDesk" :is-shown="isShown" />
  </template>
  <DiagramDiffViewer v-else-if="kind === 'diagram'" :desk="viewerDesk" />
  <DepsDiffViewer v-else-if="kind === 'deps'" :desk="viewerDesk" />
  <StructureDiffViewer v-else-if="kind === 'tree'" :desk="viewerDesk" />
  <StreamedDiffViewer v-else-if="kind === 'streamed'" :desk="viewerDesk" />
  <SpreadsheetDiffViewer v-else :desk="gridViewerDesk">
    <template #labels>
      <PaneLabels class="grid-labels" :store="store" />
    </template>
  </SpreadsheetDiffViewer>
</template>
