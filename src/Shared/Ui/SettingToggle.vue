<script setup lang="ts">
// A labelled checkbox row for a settings pane.
withDefaults(defineProps<{ isChecked?: boolean; isDisabled?: boolean }>(), {
  isChecked: false,
  isDisabled: false
})
const emit = defineEmits<{ change: [isChecked: boolean] }>()

const onChange = (changed: Event): void => {
  if (changed.target instanceof HTMLInputElement) emit('change', changed.target.checked)
}
</script>

<template>
  <label class="setting-toggle" :class="{ disabled: isDisabled }">
    <input type="checkbox" :checked="isChecked" :disabled="isDisabled" @change="onChange" />
    <span><slot /></span>
  </label>
</template>

<style scoped src="./Styles/SettingToggle.css"></style>
