<script setup lang="ts">
import { SendFailedDialog } from '../../../Modules/Sharing/renderer'
import { useShareStore } from './useShareStore'

const store = useShareStore()
</script>

<template>
  <SendFailedDialog :store="store" />
</template>
