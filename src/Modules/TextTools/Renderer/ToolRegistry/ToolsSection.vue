<script setup lang="ts">
// The Tools panel: every registered tool, narrowed by the sidebar search.
import { computed } from 'vue'
import { t } from '../../../../Shared/Ui/Locale/t'
import SidebarNoMatches from '../../../../Shared/Ui/Sidebar/SidebarNoMatches.vue'
import { namedTools } from '../../Domain/ToolRegistry/namedTools'
import type { ToolsStore } from './createToolsStore'
import ToolTiles from './ToolTiles.vue'

const props = withDefaults(
  defineProps<{
    search?: string
    store: ToolsStore
    runCommand: (action: string) => void
  }>(),
  { search: '' }
)
defineEmits<{ clearSearch: [] }>()

const query = computed(() => props.search.trim().toLowerCase())
const matches = computed(() =>
  namedTools(props.store.rows, t).filter(
    (row) =>
      row.name.toLowerCase().includes(query.value) || row.kind.toLowerCase().includes(query.value)
  )
)
</script>

<template>
  <section class="sidebar-section">
    <SidebarNoMatches v-if="!matches.length" @clear="$emit('clearSearch')" />
    <ToolTiles v-else :tools="matches" :store="store" :run-command="runCommand" />
  </section>
</template>
