<script setup lang="ts">
import { MergeView } from '../../../Modules/Merge/renderer'
import { mergeWorkbench } from './mergeWorkbench'
import { persistence } from '../Persistence/persistence'
import { useConflictsStore } from './useConflictsStore'
import { useMergeStore } from './useMergeStore'

const merge = useMergeStore()
const conflicts = useConflictsStore()
</script>

<template>
  <MergeView
    :merge="merge"
    :conflicts="conflicts"
    :workbench="mergeWorkbench"
    :persistence="persistence"
  />
</template>
