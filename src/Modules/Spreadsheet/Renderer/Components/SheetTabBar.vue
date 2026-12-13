<script setup lang="ts">
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import { t } from '../../../../Shared/Ui/Locale/t'
import type { SheetDiff } from '../../Domain/SheetDiff/SheetDiff'

// The sheets of a workbook comparison, as tabs.
defineProps<{ sheets: readonly SheetDiff[]; active: number }>()
defineEmits<{ select: [index: number] }>()

function tipOf(sheet: SheetDiff): string {
  const prefix = sheet.isHidden ? t('sheetTabBar.hiddenSheetPrefix') : ''
  if (sheet.present === 'left') return t('sheetTabBar.onlyInLeft', { prefix })
  if (sheet.present === 'right') return t('sheetTabBar.onlyInRight', { prefix })
  return `${prefix}${t('sheetTabBar.changes', sheet.changes)}`
}
</script>

<template>
  <div class="sheet-tabs band" role="tablist">
    <button
      v-for="(sheet, place) in sheets"
      :key="sheet.name"
      class="tab"
      :class="{ active: place === active, missing: sheet.present !== 'both' }"
      role="tab"
      :aria-selected="place === active"
      :data-tip="tipOf(sheet)"
      @click="$emit('select', place)"
    >
      <AppIcon v-if="sheet.isHidden" name="eye-off" class="hidden-mark" />
      <span class="name">{{ sheet.name === '' ? $t('sheetTabBar.unnamed') : sheet.name }}</span>
      <span v-if="sheet.present !== 'both'" class="badge only">{{
        $t('sheetTabBar.onlyIn', { side: sheet.present })
      }}</span>
      <span v-else-if="sheet.changes > 0" class="badge">{{ sheet.changes }}</span>
    </button>
  </div>
</template>

<style scoped src="../Styles/SheetTabBar.css"></style>
