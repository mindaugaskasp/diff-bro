<script setup lang="ts">
import { ClaudeSettings } from '../../Modules/Claude/renderer'
import { ago } from '../../renderer/src/utils/relativeTime.js'
import { copyText } from './copyText'
import { useClaudeStore } from './useClaudeStore'

const store = useClaudeStore()
</script>

<template>
  <ClaudeSettings :store="store" :age="ago" :copy-text="copyText" />
</template>
