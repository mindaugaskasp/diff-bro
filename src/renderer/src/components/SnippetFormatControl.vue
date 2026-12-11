<script setup>
import { FORMAT_TYPES } from '../../../Modules/TextTools/renderer'
import AppIcon from '../../../Shared/Ui/AppIcon.vue'

defineProps({ disabled: { type: Boolean, default: false } })
const type = defineModel('type', { type: String, required: true })
defineEmits(['format'])
</script>

<template>
  <span class="btn-select">
    <select v-model="type" :aria-label="$t('snippetFormat.typeLabel')" :disabled="disabled">
      <option v-for="entry in FORMAT_TYPES" :key="entry.id" :value="entry.id">
        {{ $t(entry.labelKey) }}
      </option>
    </select>
    <AppIcon name="chevron-down" />
  </span>
  <button type="button" class="btn btn-sm" :disabled="disabled" @click="$emit('format')">
    {{ $t('snippetFormat.format') }}
  </button>
</template>
