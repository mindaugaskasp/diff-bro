<script setup lang="ts">
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import type { SettingsGroup } from '../../Domain/Navigation/SettingsGroup'

defineProps<{ groups: readonly SettingsGroup[]; page: string; open: string | null }>()
defineEmits<{ page: [id: string]; group: [id: string] }>()
</script>

<template>
  <nav class="settings-nav" :aria-label="$t('settingsDialog.settingsSections')">
    <div v-for="group in groups" :key="group.id" class="nav-group">
      <button
        type="button"
        class="nav-item nav-group-row"
        :aria-expanded="open === group.id"
        @click="$emit('group', group.id)"
      >
        <span class="nav-label">{{ $t(group.labelKey) }}</span>
        <AppIcon class="nav-chevron" :name="open === group.id ? 'chevron-down' : 'chevron-right'" />
      </button>
      <template v-if="open === group.id">
        <button
          v-for="child in group.pages"
          :key="child.id"
          type="button"
          class="nav-item nav-child"
          :class="{ active: page === child.id }"
          :aria-current="page === child.id ? 'page' : undefined"
          @click="$emit('page', child.id)"
        >
          <span class="nav-label">{{ $t(child.labelKey) }}</span>
        </button>
      </template>
    </div>
  </nav>
</template>

<style scoped src="../Styles/SettingsNav.css"></style>
