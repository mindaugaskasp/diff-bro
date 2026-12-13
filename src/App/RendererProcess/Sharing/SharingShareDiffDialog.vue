<script setup lang="ts">
import { isUpdateNeeded } from '../../../Modules/LAN/renderer'
import { ShareDiffDialog } from '../../../Modules/Sharing/renderer'
import { useLanStore } from '../LAN/useLanStore'
import { useShareStore } from './useShareStore'

const store = useShareStore()
const lan = useLanStore()
</script>

<template>
  <ShareDiffDialog :store="store" :nearby="lan" :is-update-needed="isUpdateNeeded" />
</template>
