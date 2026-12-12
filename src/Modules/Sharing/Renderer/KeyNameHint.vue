<script setup lang="ts">
withDefaults(defineProps<{ count: string; message?: string }>(), { message: '' })
</script>

<template>
  <p class="key-name-hint">
    <span v-if="message" class="problem" role="alert">{{ message }}</span>
    <span class="count">{{ count }}</span>
  </p>
</template>

<style scoped src="./Styles/KeyNameHint.css"></style>
