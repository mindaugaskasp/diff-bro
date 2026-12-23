<script setup lang="ts">
import { computed } from 'vue'
import { ageOf } from '../../../../Shared/Ui/Row/ageOf'
import { isJustNow } from '../../../../Shared/Ui/Row/isJustNow'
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

const everyHours = computed({
  get: () => props.store.autoBackupHours,
  set: (hours: number): void => {
    props.store.setAutoBackupHours(hours)
  }
})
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
      <select v-model="everyHours">
        <option v-for="hours in BACKUP_HOURS" :key="hours" :value="hours">
          {{ $t(backupHoursKey(hours), { n: hours }) }}
        </option>
      </select>
    </label>
    <p v-if="latest" class="setting-note">
      {{
        $t(
          isJustNow(latest.at) ? 'backupSettings.lastBackupJustNow' : 'backupSettings.lastBackup',
          {
            when: ageOf(latest.at),
            kept: backups.length,
            size: byteSize(usedBytes)
          }
        )
      }}
    </p>
    <p v-else class="setting-note">{{ $t('backupSettings.noBackupsYet') }}</p>

    <div v-if="backups.length" class="prune">
      <SegmentedControl
        v-model:picked="age"
        is-compact
        :label="$t('backupSettings.olderThan')"
        :options="ages"
      />
      <button v-if="stale.length" class="btn btn-sm" :disabled="isBusy" @click="prune(Number(age))">
        {{ pruneLabel }}
      </button>
      <span v-else class="prune-none">{{ $t('backupSettings.nothingThatOld') }}</span>
    </div>

    <div v-if="backups.length" class="restore">
      <button
        v-for="copy in backups"
        :key="copy.name"
        class="btn btn-sm"
        :disabled="isBusy"
        @click="confirming = copy.name"
      >
        {{
          isJustNow(copy.at)
            ? $t('backupSettings.restoreJustNow')
            : $t('backupSettings.restoreFrom', { when: ageOf(copy.at) })
        }}
      </button>
    </div>

    <template v-if="confirming">
      <p class="dialog-note warn">
        {{ $t('backupSettings.restoringReplacesYourSnippetsAnd') }}
      </p>
      <div class="dialog-actions">
        <button class="btn btn-ghost btn-sm" @click="confirming = ''">
          {{ $t('common.cancel') }}
        </button>
        <button class="btn btn-destructive btn-sm" :disabled="isBusy" @click="restore(confirming)">
          {{ $t('backupSettings.replaceThem') }}
        </button>
      </div>
    </template>

    <template v-if="restored">
      <p class="setting-note">
        {{ $t('backupSettings.restored', { diffs: restored.diffs, snippets: restored.snippets }) }}
      </p>
      <div class="restore">
        <button type="button" class="btn btn-sm btn-primary" @click="shelf.restart()">
          {{ $t('backupSettings.restartNow') }}
        </button>
      </div>
    </template>
  </section>
</template>

<style scoped src="../Styles/BackupSettings.css"></style>
