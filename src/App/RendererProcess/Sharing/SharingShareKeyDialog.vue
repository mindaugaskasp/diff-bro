<script setup lang="ts">
import { ShareKeyDialog } from '../../../Modules/Sharing/renderer'
import { useShareStore } from './useShareStore'

const store = useShareStore()
</script>

<template>
  <ShareKeyDialog :store="store" />
</template>
