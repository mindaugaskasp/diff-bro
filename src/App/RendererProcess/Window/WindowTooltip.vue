<script setup lang="ts">
import AppTooltip from '../../../Shared/Ui/Tooltip/AppTooltip.vue'
import { useImageExportStore } from '../ImageExport/useImageExportStore'

const imageExport = useImageExportStore()
</script>

<template>
  <AppTooltip :is-capturing="imageExport.isCapturing" />
</template>
