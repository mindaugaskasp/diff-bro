<script setup lang="ts">
import { TrustedKeysDialog } from '../../../Modules/Sharing/renderer'
import { useShareStore } from './useShareStore'

const store = useShareStore()
</script>

<template>
  <TrustedKeysDialog :store="store" />
</template>
