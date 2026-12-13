<script setup lang="ts">
import { KeysPanel } from '../../../Modules/Sharing/renderer'
import { useShareStore } from './useShareStore'

withDefaults(defineProps<{ search?: string }>(), { search: '' })
const store = useShareStore()
</script>

<template>
  <KeysPanel :store="store" :search="search" />
</template>
