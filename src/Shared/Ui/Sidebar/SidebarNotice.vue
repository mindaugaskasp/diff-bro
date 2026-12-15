<script setup lang="ts">
defineProps<{ notice: string }>()
</script>

<template>
  <Transition name="sidebar-notice">
    <p v-if="notice" class="sidebar-notice" role="status" aria-live="polite">
      {{ notice }}
    </p>
  </Transition>
</template>

<style scoped src="./Styles/SidebarNotice.css"></style>
