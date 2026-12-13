<script setup lang="ts">
import AppTooltip from '../../Shared/Ui/AppTooltip.vue'
import { useImageExportStore } from './useImageExportStore'

const imageExport = useImageExportStore()
</script>

<template>
  <AppTooltip :is-capturing="imageExport.isCapturing" />
</template>
