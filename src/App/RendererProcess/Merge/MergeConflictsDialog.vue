<script setup lang="ts">
import { ConflictsDialog } from '../../../Modules/Merge/renderer'
import { useConflictsStore } from './useConflictsStore'
import { useMergeStore } from './useMergeStore'

const merge = useMergeStore()
const conflicts = useConflictsStore()
</script>

<template>
  <ConflictsDialog :merge="merge" :conflicts="conflicts" />
</template>
