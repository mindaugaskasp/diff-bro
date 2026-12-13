<script setup lang="ts">
import { PairingDialogs } from '../../../Modules/LAN/renderer'
import { copyText } from '../Clipboard/copyText'
import { useLanStore } from './useLanStore'

const store = useLanStore()
</script>

<template>
  <PairingDialogs :store="store" :copy-text="copyText" />
</template>
