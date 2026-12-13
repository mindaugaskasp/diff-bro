<script setup lang="ts">
// The Tools panel: every registered tool, narrowed by the sidebar search.
import { computed } from 'vue'
import { t } from '../../../../Shared/Ui/Locale/t'
import { namedTools } from '../../Domain/ToolRegistry/namedTools'
import type { ToolsStore } from './createToolsStore'
import ToolTiles from './ToolTiles.vue'

const props = withDefaults(
  defineProps<{
    search?: string
    tags?: readonly string[]
    store: ToolsStore
    runCommand: (action: string) => void
  }>(),
  { search: '', tags: () => [] }
)

const query = computed(() => props.search.trim().toLowerCase())
// A tool carries no tags, so any tag filter excludes every one.
const matches = computed(() => {
  if (props.tags.length > 0) return []
  return namedTools(props.store.rows, t).filter(
    (row) =>
      row.name.toLowerCase().includes(query.value) || row.kind.toLowerCase().includes(query.value)
  )
})
</script>

<template>
  <section class="sidebar-section">
    <ToolTiles :tools="matches" :store="store" :run-command="runCommand" />
  </section>
</template>
