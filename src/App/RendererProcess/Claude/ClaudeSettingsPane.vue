<script setup lang="ts">
import { ClaudeSettings } from '../../../Modules/Claude/renderer'
import { ageOf } from '../../../Shared/Ui/Row/ageOf'
import { copyText } from '../Clipboard/copyText'
import { useClaudeStore } from './useClaudeStore'

const store = useClaudeStore()
</script>

<template>
  <ClaudeSettings :store="store" :age="ageOf" :copy-text="copyText" />
</template>
