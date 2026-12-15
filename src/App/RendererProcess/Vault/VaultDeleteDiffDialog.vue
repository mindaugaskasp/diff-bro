<script setup lang="ts">
import { DeleteDiffDialog } from '../../../Modules/Vault/renderer'
import { useVaultStore } from './useVaultStore'

const store = useVaultStore()
</script>

<template>
  <DeleteDiffDialog :store="store" />
</template>
