<script setup lang="ts">
import { NotificationBell } from '../../../Modules/LAN/renderer'
import { useLanStore } from './useLanStore'

const store = useLanStore()
</script>

<template>
  <NotificationBell :store="store" />
</template>
