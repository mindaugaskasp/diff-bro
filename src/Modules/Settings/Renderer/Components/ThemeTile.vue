<script setup lang="ts">
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import type { Theme } from '../../Domain/Theme/Theme'

// One theme in the picker, as a specimen strip: a ground, an accent, a rule
// of text and the pair of a diff.
defineProps<{ theme: Theme; isActive: boolean }>()
defineEmits<{ pick: [] }>()
</script>

<template>
  <button
    type="button"
    class="theme-tile"
    :class="{ active: isActive }"
    :aria-pressed="isActive"
    :aria-label="$t('settingsDialog.useTheme', { name: theme.label })"
    @click="$emit('pick')"
  >
    <span class="specimen" :style="{ background: theme.swatch.bg }">
      <span class="sp-bar accent" :style="{ background: theme.swatch.accent }"></span>
      <span class="sp-bar ink" :class="{ onDark: theme.dark }"></span>
      <span class="sp-dots">
        <span class="sp-dot" :style="{ background: theme.swatch.add }"></span>
        <span class="sp-dot" :style="{ background: theme.swatch.del }"></span>
      </span>
    </span>
    <span class="tile-name">
      <span class="tile-label">{{ theme.label }}</span>
      <AppIcon v-if="isActive" name="check" class="tile-check" />
    </span>
  </button>
</template>

<style scoped src="../Styles/ThemeTile.css"></style>
