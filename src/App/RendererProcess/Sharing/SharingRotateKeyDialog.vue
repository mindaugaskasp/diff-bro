<script setup lang="ts">
import { RotateKeyDialog } from '../../../Modules/Sharing/renderer'
import { useShareStore } from './useShareStore'

const store = useShareStore()
</script>

<template>
  <RotateKeyDialog :store="store" />
</template>
