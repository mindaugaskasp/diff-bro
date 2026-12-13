import { type ComputedRef, type Ref, computed, ref } from 'vue'
import { t } from '../../../Shared/Ui/Locale/t'
import type { BackupCopy } from '../Domain/Backup/BackupCopy'
import { backupBytes } from '../Domain/Backup/backupBytes'
import { byteSize } from '../Domain/Backup/byteSize'
import { staleBackups } from '../Domain/Backup/staleBackups'

type Age = '7' | '14'

export interface BackupPrune {
  readonly age: Ref<Age>
  readonly ages: ComputedRef<readonly { readonly id: Age; readonly label: string }[]>
  readonly usedBytes: ComputedRef<number>
  readonly stale: ComputedRef<readonly BackupCopy[]>
  // The button names its consequence, not just "clear old backups".
  readonly pruneLabel: ComputedRef<string>
}

// What the backups cost, and what a prune would give back, named before it happens.
export function useBackupPrune(backups: Ref<readonly BackupCopy[]>): BackupPrune {
  const age = ref<Age>('7')
  const stale = computed(() =>
    staleBackups(backups.value, { days: Number(age.value), now: Date.now() })
  )
  return {
    age,
    ages: computed(() => [
      { id: '7', label: t('backupSettings.oneWeek') },
      { id: '14', label: t('backupSettings.twoWeeks') }
    ]),
    usedBytes: computed(() => backupBytes(backups.value)),
    stale,
    pruneLabel: computed(() =>
      stale.value.length === 0
        ? t('backupSettings.nothingThatOld')
        : t(
            'backupSettings.deleteStale',
            { size: byteSize(backupBytes(stale.value)) },
            stale.value.length
          )
    )
  }
}
