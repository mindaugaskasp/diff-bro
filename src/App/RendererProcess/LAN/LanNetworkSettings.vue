<script setup lang="ts">
import { NetworkSettings } from '../../../Modules/LAN/renderer'
import { useLanStore } from './useLanStore'

const store = useLanStore()
</script>

<template>
  <NetworkSettings :store="store" />
</template>
