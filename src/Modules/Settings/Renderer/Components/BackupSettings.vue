<script setup lang="ts">
import { computed } from 'vue'
import { ageOf } from '../../../../Shared/Ui/Row/ageOf'
import SegmentedControl from '../../../../Shared/Ui/Control/SegmentedControl.vue'
import SettingToggle from '../../../../Shared/Ui/Control/SettingToggle.vue'
import { BACKUP_HOURS } from '../../Domain/Backup/backupHours'
import { backupHoursKey } from '../../Domain/Backup/backupHoursKey'
import { byteSize } from '../../Domain/Backup/byteSize'
import type { BackupShelf } from '../BackupShelf'
import type { SettingsStore } from '../SettingsStore'
import { useBackupPrune } from '../useBackupPrune'
import { useBackupShelf } from '../useBackupShelf'

// On by default: a store file going bad gives no warning and takes work you cannot recreate.
const props = defineProps<{ store: SettingsStore; shelf: BackupShelf }>()
const { backups, isBusy, restored, confirming, prune, restore } = useBackupShelf(props.shelf)
const { age, ages, usedBytes, stale, pruneLabel } = useBackupPrune(backups)
const latest = computed(() => backups.value[0] ?? null)

const setHours = (picked: Event): void => {
  if (picked.target instanceof HTMLSelectElement)
    props.store.setAutoBackupHours(picked.target.value)
}
</script>

<template>
  <section>
    <h4>{{ $t('backupSettings.backups') }}</h4>
    <p class="dialog-note">
      {{ $t('backupSettings.keepsARollingCopyOf') }}
    </p>

    <SettingToggle :is-checked="store.autoBackup" @change="store.setAutoBackup">
      {{ $t('backupSettings.backUpAutomatically') }}
    </SettingToggle>

    <label v-if="store.autoBackup" class="every">
      <span>{{ $t('backupSettings.atMostOnceEvery') }}</span>
      <select :value="store.autoBackupHours" @change="setHours">
        <option v-for="hours in BACKUP_HOURS" :key="hours" :value="hours">
          {{ $t(backupHoursKey(hours), { n: hours }) }}
        </option>
      </select>
    </label>
    <p v-if="store.autoBackup" class="hint">
      {{ $t('backupSettings.takenAfterASaveNever') }}
    </p>

    <p v-if="latest" class="hint">
      {{
        $t('backupSettings.lastBackup', {
          when: ageOf(latest.at),
          kept: backups.length,
          size: byteSize(usedBytes)
        })
      }}
    </p>
    <p v-else class="hint">{{ $t('backupSettings.noBackupsYet') }}</p>

    <div v-if="backups.length" class="prune">
      <SegmentedControl
        v-model:picked="age"
        is-compact
        :label="$t('backupSettings.olderThan')"
        :options="ages"
      />
      <button class="btn btn-sm" :disabled="isBusy || !stale.length" @click="prune(Number(age))">
        {{ pruneLabel }}
      </button>
    </div>

    <div v-if="backups.length" class="restore">
      <button
        v-for="copy in backups"
        :key="copy.name"
        class="btn btn-sm"
        :disabled="isBusy"
        @click="confirming = copy.name"
      >
        {{ $t('backupSettings.restoreFrom', { when: ageOf(copy.at) }) }}
      </button>
    </div>

    <template v-if="confirming">
      <p class="dialog-note warn">
        {{ $t('backupSettings.restoringReplacesYourSnippetsAnd') }}
      </p>
      <div class="dialog-actions">
        <button class="btn btn-destructive btn-sm" :disabled="isBusy" @click="restore(confirming)">
          {{ $t('backupSettings.replaceThem') }}
        </button>
        <button class="btn btn-ghost btn-sm" @click="confirming = ''">
          {{ $t('common.cancel') }}
        </button>
      </div>
    </template>

    <p v-if="restored" class="hint">
      {{ $t('backupSettings.restored', { diffs: restored.diffs, snippets: restored.snippets }) }}
    </p>
  </section>
</template>

<style scoped src="../Styles/BackupSettings.css"></style>
