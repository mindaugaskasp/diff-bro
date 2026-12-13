<script setup>
import { computed } from 'vue'
import { useSettingsStore } from '../../../App/Renderer/useSettingsStore'
import { t } from '../i18n'
import { SYSTEM_TILE, THEMES } from '../../../Modules/Settings/renderer'
import { LOCALES } from '../../../Shared/I18n/locales'
import SettingToggle from '../../../Shared/Ui/SettingToggle.vue'
import ThemeTile from './ThemeTile.vue'
import EditorTextSetting from './EditorTextSetting.vue'

const settings = useSettingsStore()

// Grouped by ground, which is the question people arrive with. Seven each.
// A computed, not a const: a t() resolved once at setup freezes the startup
// locale. Literal keys, so check:i18n can see the call sites.
const groups = computed(() => [
  {
    key: 'light',
    label: t('settingsAppearance.groundLight'),
    themes: THEMES.filter((x) => !x.dark)
  },
  { key: 'dark', label: t('settingsAppearance.groundDark'), themes: THEMES.filter((x) => x.dark) }
])

function toggleDailyTheme(on) {
  settings.setRotateThemeDaily(on)
  settings.resolveActiveTheme()
}
</script>

<template>
  <section class="settings-appearance">
    <h4>{{ $t('settingsDialog.theme') }}</h4>
    <div class="theme-grid">
      <ThemeTile
        :theme="SYSTEM_TILE"
        :active="settings.pickedTheme === SYSTEM_TILE.id"
        @pick="settings.setTheme(SYSTEM_TILE.id)"
      />
    </div>
    <template v-for="group in groups" :key="group.key">
      <p class="group-label">{{ group.label }}</p>
      <div class="theme-grid">
        <ThemeTile
          v-for="entry in group.themes"
          :key="entry.id"
          :theme="entry"
          :active="settings.pickedTheme === entry.id"
          @pick="settings.setTheme(entry.id)"
        />
      </div>
    </template>
    <SettingToggle :is-checked="settings.rotateThemeDaily" @change="toggleDailyTheme">
      {{ $t('settingsDialog.rotateTheAppThemeDaily') }}
    </SettingToggle>
    <p class="hint">{{ $t('settingsDialog.offByDefaultWhenOff') }}</p>

    <h4>{{ $t('settings.language.label') }}</h4>
    <label class="row">
      <span>{{ $t('settingsAppearance.interfaceLanguage') }}</span>
      <select
        :value="settings.activeLocale"
        :aria-label="$t('settings.language.label')"
        @change="settings.setLocale($event.target.value)"
      >
        <option v-for="l in LOCALES" :key="l.id" :value="l.id">{{ l.name }}</option>
      </select>
    </label>
    <p class="hint">{{ $t('settings.language.hint') }}</p>

    <EditorTextSetting />
  </section>
</template>

<style scoped src="./styles/SettingsDialog.css"></style>
