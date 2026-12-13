<script setup>
import { useSettingsStore } from '../../../App/Renderer/useSettingsStore'
import SettingToggle from '../../../Shared/Ui/SettingToggle.vue'

const settings = useSettingsStore()
</script>

<template>
  <section class="settings-behaviour">
    <h4>{{ $t('settingsAppearance.behaviour') }}</h4>
    <SettingToggle :is-checked="settings.showRowTags" @change="settings.setShowRowTags">
      {{ $t('settingsDialog.showTagsOnSidebarRows') }}
    </SettingToggle>
    <p class="hint">{{ $t('settingsAppearance.rowTagsHint') }}</p>
    <SettingToggle :is-checked="settings.nestMultiTag" @change="settings.setNestMultiTag">
      {{ $t('settingsDialog.nestMultiTag') }}
    </SettingToggle>
    <SettingToggle :is-checked="settings.shutterSound" @change="settings.setShutterSound">
      {{ $t('settingsDialog.playAShutterSoundWhen') }}
    </SettingToggle>
    <SettingToggle :is-checked="settings.maximizeDialogs" @change="settings.setMaximizeDialogs">
      {{ $t('settingsDialog.maximizeToolSnippet') }}
    </SettingToggle>
  </section>
</template>

<style scoped src="./styles/SettingsDialog.css"></style>
