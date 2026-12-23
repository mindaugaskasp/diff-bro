<script setup lang="ts">
import { computed } from 'vue'
import { LOCALES } from '../../../../Shared/I18n/locales'
import SettingToggle from '../../../../Shared/Ui/Control/SettingToggle.vue'
import { t } from '../../../../Shared/Ui/Locale/t'
import { SYSTEM_TILE } from '../../Domain/Theme/systemTile'
import { THEMES } from '../../Domain/Theme/themes'
import type { SettingsStore } from '../SettingsStore'
import ThemeTile from './ThemeTile.vue'

// The themes, the language, and below them what the editor's text looks
// like, which the shell hands in.
const props = defineProps<{ store: SettingsStore }>()

// By ground, which is the question people come with; System leads the light ones.
const groups = computed(() => [
  {
    key: 'light',
    label: t('settingsAppearance.groundSystemAndLight'),
    themes: [SYSTEM_TILE, ...THEMES.filter((theme) => !theme.dark)]
  },
  {
    key: 'dark',
    label: t('settingsAppearance.groundDark'),
    themes: THEMES.filter((theme) => theme.dark)
  }
])

function toggleDailyTheme(isOn: boolean): void {
  props.store.setRotateThemeDaily(isOn)
  props.store.resolveActiveTheme()
}

const pickedLocale = computed({
  get: () => props.store.activeLocale,
  set: (id: string): void => {
    props.store.setLocale(id)
  }
})
const pickedPlacement = computed({
  get: () => props.store.tabPlacement,
  set: (placement: string): void => {
    props.store.setTabPlacement(placement)
  }
})
</script>

<template>
  <section class="settings-appearance">
    <h4>{{ $t('settingsDialog.theme') }}</h4>
    <template v-for="group in groups" :key="group.key">
      <p class="group-label">{{ group.label }}</p>
      <div class="theme-grid">
        <ThemeTile
          v-for="entry in group.themes"
          :key="entry.id"
          :theme="entry"
          :is-active="store.pickedTheme === entry.id"
          @pick="store.setTheme(entry.id)"
        />
      </div>
    </template>
    <SettingToggle :is-checked="store.rotateThemeDaily" @change="toggleDailyTheme">
      {{ $t('settingsDialog.randomThemeEachDay') }}
    </SettingToggle>
    <p class="setting-note">{{ $t('settingsDialog.changesAtMidnight') }}</p>

    <h4>{{ $t('settings.language.label') }}</h4>
    <label class="row">
      <span>{{ $t('settingsAppearance.interfaceLanguage') }}</span>
      <select v-model="pickedLocale" :aria-label="$t('settings.language.label')">
        <option v-for="locale in LOCALES" :key="locale.id" :value="locale.id">
          {{ locale.name }}
        </option>
      </select>
    </label>
    <p class="setting-note">{{ $t('settings.language.hint') }}</p>

    <h4>{{ $t('settingsAppearance.tabs') }}</h4>
    <label class="row">
      <span>{{ $t('settingsAppearance.tabPlacement') }}</span>
      <select v-model="pickedPlacement" :aria-label="$t('settingsAppearance.tabPlacement')">
        <option value="top">{{ $t('settingsAppearance.placementTop') }}</option>
        <option value="left">{{ $t('settingsAppearance.placementLeft') }}</option>
        <option value="right">{{ $t('settingsAppearance.placementRight') }}</option>
      </select>
    </label>

    <slot />
  </section>
</template>

<style scoped src="../Styles/SettingsDialog.css"></style>
