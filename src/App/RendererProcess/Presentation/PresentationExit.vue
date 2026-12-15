<script setup lang="ts">
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import { useCommands } from '../Command/useCommands'

const { run } = useCommands()
</script>

<template>
  <button type="button" class="btn btn-sm present-exit" @click="run('toggle-presentation')">
    <AppIcon name="restore" />{{ $t('presentation.exit') }}
  </button>
</template>

<style scoped src="./Styles/PresentationExit.css"></style>
