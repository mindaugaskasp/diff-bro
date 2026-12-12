<script setup lang="ts">
import { computed } from 'vue'
import { RemoveTrustedKeyDialog } from '../../Modules/Sharing/renderer'
import { ago } from '../../renderer/src/utils/relativeTime.js'
import { useShareStore } from './useShareStore'
import { useVaultStore } from './useVaultStore'

const store = useShareStore()
const vault = useVaultStore()
const sent = computed(() => vault.sharedWith(store.pendingRemoval?.fingerprint ?? ''))
const agoText = (time: number): string => ago(time)
</script>

<template>
  <RemoveTrustedKeyDialog :store="store" :sent="sent" :ago="agoText" />
</template>
