<script setup lang="ts">
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import type { TourRow } from '../../Domain/Tour/tourRows'

withDefaults(defineProps<{ row: TourRow; isDisabled?: boolean }>(), { isDisabled: false })
defineEmits<{ take: [id: string] }>()
</script>

<template>
  <div class="tour-row" :data-tour-row="row.id">
    <span class="glyph-well" :data-hue="row.hue"><AppIcon :name="row.icon" /></span>
    <span class="tr-text">
      <span class="tr-name">{{ $t(row.nameKey) }}</span>
      <span class="tr-summary">{{ $t(row.summaryKey, { count: row.steps }) }}</span>
    </span>
    <span v-if="row.isNew" class="new-badge">{{ $t('settingsTours.new') }}</span>
    <span v-else-if="row.isDone" class="tr-state">{{ $t('settingsTours.done') }}</span>
    <button type="button" class="btn btn-sm" :disabled="isDisabled" @click="$emit('take', row.id)">
      {{ row.isDone ? $t('settingsTours.replay') : $t('settingsTours.start') }}
    </button>
  </div>
</template>

<style scoped src="../Styles/TourRow.css"></style>
