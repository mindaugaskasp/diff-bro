<script setup lang="ts">
import ChangeStepper from '../../../../Shared/Ui/ChangeStep/ChangeStepper.vue'
import type { DiagramDiff } from '../../Domain/Diagram/DiagramDiff'
import type { GraphStatus } from '../../Domain/Diagram/GraphStatus'

// What changed between two diagrams, in words, under the picture.
defineProps<{
  full: DiagramDiff | null
  isDrifting: boolean
  hiddenCount: number
  place: number
  changeCount: number
}>()
const emit = defineEmits<{ step: [delta: 1 | -1] }>()

const tally = (rows: readonly { readonly status: GraphStatus }[], status: GraphStatus): number =>
  rows.filter((row) => row.status === status).length
</script>

<template>
  <div class="status-band">
    <span v-if="full">
      {{ $t('diagramDiffViewer.nodes') }}
      <span class="add">{{ $t('count.added', tally(full.nodes, 'added')) }}</span> ·
      <span class="chg">{{
        $t('count.changed', tally(full.nodes, 'changed') + tally(full.nodes, 'renamed'))
      }}</span>
      ·
      <span class="del">{{ $t('count.removed', tally(full.nodes, 'removed')) }}</span>
    </span>
    <span v-if="full">
      {{ $t('diagramDiffViewer.edges') }}
      <span class="add">{{ $t('count.added', tally(full.edges, 'added')) }}</span> ·
      <span class="del">{{ $t('count.removed', tally(full.edges, 'removed')) }}</span>
    </span>
    <slot name="origin" />
    <span class="band-end">
      <span
        v-if="isDrifting"
        class="dg-drift"
        :data-tip="$t('diagramDiffViewer.alignedAtTheFirstNode')"
      >
        {{ $t('diagramDiffViewer.laidOutApart') }}
      </span>
      <span v-if="hiddenCount > 0" class="dg-hidden">{{
        $t('count.unchangedHidden', hiddenCount)
      }}</span>
      <ChangeStepper :place="place" :total="changeCount" @step="emit('step', $event)" />
    </span>
  </div>
</template>
