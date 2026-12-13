<script setup lang="ts">
import { computed } from 'vue'
import { RemoveTrustedKeyDialog } from '../../../Modules/Sharing/renderer'
import { ageOf } from '../../../Shared/Ui/Row/ageOf'
import { useShareStore } from './useShareStore'
import { useVaultStore } from '../Vault/useVaultStore'

const store = useShareStore()
const vault = useVaultStore()
const sent = computed(() => vault.sharedWith(store.pendingRemoval?.fingerprint ?? ''))
const agoText = (time: number): string => ageOf(time)
</script>

<template>
  <RemoveTrustedKeyDialog :store="store" :sent="sent" :ago="agoText" />
</template>
