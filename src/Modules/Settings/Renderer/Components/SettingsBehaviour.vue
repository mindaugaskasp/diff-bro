<script setup lang="ts">
import SettingToggle from '../../../../Shared/Ui/Control/SettingToggle.vue'
import type { SettingsStore } from '../SettingsStore'

defineProps<{ store: SettingsStore }>()
defineEmits<{ keepSession: [isOn: boolean] }>()
</script>

<template>
  <section class="settings-behaviour">
    <h4>{{ $t('settingsAppearance.behaviour') }}</h4>
    <SettingToggle :is-checked="store.showRowTags" @change="store.setShowRowTags">
      {{ $t('settingsDialog.showTagsOnSidebarRows') }}
    </SettingToggle>
    <p class="setting-note">{{ $t('settingsAppearance.rowTagsHint') }}</p>
    <SettingToggle :is-checked="store.nestMultiTag" @change="store.setNestMultiTag">
      {{ $t('settingsDialog.nestMultiTag') }}
    </SettingToggle>
    <SettingToggle :is-checked="store.shutterSound" @change="store.setShutterSound">
      {{ $t('settingsDialog.playAShutterSoundWhen') }}
    </SettingToggle>
    <SettingToggle :is-checked="store.maximizeDialogs" @change="store.setMaximizeDialogs">
      {{ $t('settingsDialog.maximizeToolSnippet') }}
    </SettingToggle>
    <p class="setting-note">{{ $t('settingsDialog.maximizeNote') }}</p>

    <h4>{{ $t('storageSettings.onLaunch') }}</h4>
    <SettingToggle :is-checked="store.restoreSession" @change="$emit('keepSession', $event)">
      {{ $t('storageSettings.reopenTheComparisonsThatWere') }}
    </SettingToggle>
    <p class="setting-note">{{ $t('storageSettings.onByDefaultTurningIt') }}</p>

    <h4>{{ $t('storageSettings.whenTheStripIsFull') }}</h4>
    <SettingToggle :is-checked="store.autoCloseOldest" @change="store.setAutoCloseOldest">
      {{ $t('storageSettings.closeTheOldestComparison') }}
    </SettingToggle>
    <p class="setting-note">{{ $t('storageSettings.offByDefaultAnUnsaved') }}</p>
  </section>
</template>

<style scoped src="../Styles/SettingsDialog.css"></style>
