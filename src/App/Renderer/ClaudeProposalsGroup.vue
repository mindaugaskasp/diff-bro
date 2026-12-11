<script setup lang="ts">
import { computed } from 'vue'
import { ProposalsGroup } from '../../Modules/Claude/renderer'
import { useTabsStore } from '../../renderer/src/stores/tabsStore.js'
import { useClaudeStore } from './useClaudeStore'

defineProps<{ kind: 'snippet' | 'comparison' }>()

const store = useClaudeStore()
const tabs = useTabsStore()
const activeTabId = computed(() => (typeof tabs.activeId === 'string' ? tabs.activeId : null))
</script>

<template>
  <ProposalsGroup :store="store" :kind="kind" :active-tab-id="activeTabId" />
</template>
