<script setup lang="ts">
import SettingToggle from '../../../../Shared/Ui/Control/SettingToggle.vue'
import type { BackupShelf } from '../BackupShelf'
import type { SettingsStore } from '../SettingsStore'
import type { StorageFolder } from '../StorageFolder'
import { useBusy } from '../useBusy'
import { useFolderPlace } from '../useFolderPlace'
import BackupSettings from './BackupSettings.vue'

const props = defineProps<{ store: SettingsStore; folder: StorageFolder; shelf: BackupShelf }>()
defineEmits<{ keepSession: [isOn: boolean] }>()
const { dir, isDefault } = useFolderPlace(props.folder.place)
const { isBusy, whileBusy } = useBusy()
const choose = (): Promise<void> => whileBusy(props.folder.choose)
const reset = (): Promise<void> => whileBusy(props.folder.reset)
</script>

<template>
  <section>
    <h4>{{ $t('storageSettings.dataFolder') }}</h4>
    <i18n-t keypath="storageSettings.intro" tag="p" class="dialog-note">
      <template #survives
        ><strong>{{ $t('storageSettings.survivesAReinstall') }}</strong></template
      >
    </i18n-t>
    <div class="path">
      <code :title="dir">{{ dir }}</code>
      <span v-if="isDefault" class="badge">{{ $t('logSettings.default') }}</span>
    </div>
    <div class="dialog-actions">
      <button class="btn" :disabled="isBusy" @click="folder.reveal()">
        {{ $t('storageSettings.reveal') }}
      </button>
      <button class="btn" :disabled="isBusy || isDefault" @click="reset">
        {{ $t('storageSettings.useDefault') }}
      </button>
      <button class="btn btn-primary" :disabled="isBusy" @click="choose">
        {{ $t('storageSettings.changeFolder') }}
      </button>
    </div>
    <p class="setting-note">{{ $t('storageSettings.changingTheFolderRestartsDiff') }}</p>

    <BackupSettings :store="store" :shelf="shelf" />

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
