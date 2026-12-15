<script setup lang="ts">
import { AddTrustedKeyDialog } from '../../../Modules/Sharing/renderer'
import { useShareStore } from './useShareStore'

const store = useShareStore()
</script>

<template>
  <AddTrustedKeyDialog :store="store" />
</template>
