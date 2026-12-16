<script setup lang="ts">
import type { SettingsGroup } from '../../Domain/Navigation/SettingsGroup'

defineProps<{ groups: readonly SettingsGroup[]; page: string }>()
defineEmits<{ page: [id: string] }>()
</script>

<template>
  <nav class="settings-nav" :aria-label="$t('settingsDialog.settingsSections')">
    <div
      v-for="group in groups"
      :key="group.id"
      class="nav-group"
      role="group"
      :aria-labelledby="`settings-group-${group.id}`"
    >
      <span :id="`settings-group-${group.id}`" class="nav-heading">{{ $t(group.labelKey) }}</span>
      <button
        v-for="child in group.pages"
        :key="child.id"
        type="button"
        class="nav-item"
        :class="{ active: page === child.id }"
        :aria-current="page === child.id ? 'page' : undefined"
        @click="$emit('page', child.id)"
      >
        <span class="nav-label">{{ $t(child.labelKey) }}</span>
      </button>
    </div>
  </nav>
</template>

<style scoped src="../Styles/SettingsNav.css"></style>
