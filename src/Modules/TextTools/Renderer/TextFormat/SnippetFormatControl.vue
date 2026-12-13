<script setup lang="ts">
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import { FORMAT_TYPES } from '../../Domain/TextFormat/formatTypes'

withDefaults(defineProps<{ isDisabled?: boolean }>(), { isDisabled: false })
const type = defineModel<string>('type', { required: true })
defineEmits<{ format: [] }>()
</script>

<template>
  <span class="btn-select">
    <select v-model="type" :aria-label="$t('snippetFormat.typeLabel')" :disabled="isDisabled">
      <option v-for="entry in FORMAT_TYPES" :key="entry.id" :value="entry.id">
        {{ $t(entry.labelKey) }}
      </option>
    </select>
    <AppIcon name="chevron-down" />
  </span>
  <button type="button" class="btn btn-sm" :disabled="isDisabled" @click="$emit('format')">
    {{ $t('snippetFormat.format') }}
  </button>
</template>
