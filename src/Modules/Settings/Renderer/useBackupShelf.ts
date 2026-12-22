import { type Ref, onMounted, ref } from 'vue'
import type { BackupCopy } from '../Domain/Backup/BackupCopy'
import type { BackupShelf } from './BackupShelf'
import type { RestoredCounts } from './RestoredCounts'

export interface BackupShelfShown {
  readonly backups: Ref<readonly BackupCopy[]>
  readonly isBusy: Ref<boolean>
  readonly restored: Ref<RestoredCounts | null>
  // The backup a restore waits to be confirmed for; empty when none.
  readonly confirming: Ref<string>
  readonly prune: (days: number) => Promise<void>
  readonly restore: (name: string) => Promise<void>
}

export function useBackupShelf(shelf: BackupShelf): BackupShelfShown {
  const backups = ref<readonly BackupCopy[]>([])
  const isBusy = ref(false)
  const restored = ref<RestoredCounts | null>(null)
  const confirming = ref('')
  const refresh = async (): Promise<void> => {
    backups.value = await shelf.readBackups()
  }
  onMounted(() => void refresh())
  const prune = async (days: number): Promise<void> => {
    isBusy.value = true
    await shelf.prune(days)
    isBusy.value = false
    await refresh()
  }
  const restore = async (name: string): Promise<void> => {
    isBusy.value = true
    const counts = await shelf.restore(name)
    isBusy.value = false
    confirming.value = ''
    if (counts !== null) restored.value = counts
    await refresh()
  }
  return { backups, isBusy, restored, confirming, prune, restore }
}
