<script setup lang="ts">
import { computed } from 'vue'

// A labelled checkbox row for a settings pane.
const props = withDefaults(defineProps<{ isChecked?: boolean; isDisabled?: boolean }>(), {
  isChecked: false,
  isDisabled: false
})
const emit = defineEmits<{ change: [isChecked: boolean] }>()

const isCheckedNow = (): boolean => props.isChecked
const tellChange = (isNow: boolean): void => {
  emit('change', isNow)
}
const isBoxChecked = computed({ get: isCheckedNow, set: tellChange })
</script>

<template>
  <label class="setting-toggle" :class="{ disabled: isDisabled }">
    <input v-model="isBoxChecked" type="checkbox" :disabled="isDisabled" />
    <span><slot /></span>
  </label>
</template>

<style scoped src="./Styles/SettingToggle.css"></style>
