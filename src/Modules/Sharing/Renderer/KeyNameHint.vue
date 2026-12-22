<script setup lang="ts">
withDefaults(defineProps<{ count: string; message?: string; isInvalid?: boolean }>(), {
  message: '',
  isInvalid: false
})
</script>

<template>
  <p class="key-name-hint">
    <span v-if="message" class="problem" :class="{ invalid: isInvalid }" role="alert">{{
      message
    }}</span>
    <span class="count">{{ count }}</span>
  </p>
</template>

<style scoped src="./Styles/KeyNameHint.css"></style>
