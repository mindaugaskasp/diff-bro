<script setup lang="ts">
import { KeysPanel } from '../../../Modules/Sharing/renderer'
import { useUiStore } from '../Window/useUiStore'
import { useShareStore } from './useShareStore'

withDefaults(defineProps<{ search?: string }>(), { search: '' })
const store = useShareStore()
const shell = useUiStore()
</script>

<template>
  <KeysPanel :store="store" :search="search" @clear-search="shell.sidebarQuery = ''" />
</template>
