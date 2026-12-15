<script setup lang="ts">
import AppIcon from '../Icons/AppIcon.vue'

const emit = defineEmits<{ reveal: [] }>()
</script>

<template>
  <button
    class="row-btn"
    :data-tip="$t('showInFolder.tip')"
    :aria-label="$t('showInFolder.label')"
    @click="emit('reveal')"
  >
    <AppIcon name="folder" />
  </button>
</template>
