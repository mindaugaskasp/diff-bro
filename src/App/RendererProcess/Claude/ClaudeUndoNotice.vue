<script setup lang="ts">
import { ProposalUndoNotice } from '../../../Modules/Claude/renderer'
import { useClaudeStore } from './useClaudeStore'

const store = useClaudeStore()
</script>

<template>
  <ProposalUndoNotice :store="store" />
</template>
