<script setup lang="ts">
// `hintId` is what the name field names in aria-describedby.
withDefaults(
  defineProps<{ count: string; hintId: string; message?: string; isInvalid?: boolean }>(),
  { message: '', isInvalid: false }
)
</script>

<template>
  <p :id="hintId" class="key-name-hint">
    <span v-if="message" class="problem" :class="{ invalid: isInvalid }" role="alert">{{
      message
    }}</span>
    <span class="count">{{ count }}</span>
  </p>
</template>

<style scoped src="./Styles/KeyNameHint.css"></style>
