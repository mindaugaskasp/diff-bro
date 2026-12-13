<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { SidebarNav } from '../../../Modules/Settings/renderer'
import { useClaudeStore } from '../Claude/useClaudeStore'
import { useSettingsStore } from './useSettingsStore'

const store = useSettingsStore()
const claude = useClaudeStore()
onMounted(() => void claude.loadInbox())
// Claude's proposals wait in Snippets and Diffs, and the segment says how many.
const waiting = computed(() => ({
  snippets: claude.snippetProposals().length,
  diffs: claude.diffProposals().length
}))
</script>

<template>
  <SidebarNav :store="store" :waiting="waiting" />
</template>
