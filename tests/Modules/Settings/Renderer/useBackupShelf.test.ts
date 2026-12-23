import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import type { BackupCopy } from '../../../../src/Modules/Settings/Domain/Backup/BackupCopy'
import type { BackupShelf } from '../../../../src/Modules/Settings/Renderer/BackupShelf'
import { useBackupShelf } from '../../../../src/Modules/Settings/Renderer/useBackupShelf'
import { mountedIn } from '../../../Shared/Ui/mountedIn'
import type { RestoredCounts } from '../../../../src/Modules/Settings/Renderer/RestoredCounts'

const settle = async (): Promise<void> => {
  await nextTick()
  await Promise.resolve()
}

function shelfOf(
  copies: BackupCopy[],
  restored: RestoredCounts | null
): { shelf: BackupShelf; asked: string[] } {
  const asked: string[] = []
  const shelf: BackupShelf = {
    readBackups: async () => Promise.resolve([...copies]),
    prune: async (days) => {
      asked.push(`prune ${String(days)}`)
      copies.pop()
      return Promise.resolve()
    },
    restore: async (name) => {
      asked.push(`restore ${name}`)
      return Promise.resolve(restored)
    },
    restart: async () => Promise.resolve()
  }
  return { shelf, asked }
}

const COPIES: BackupCopy[] = [
  { name: 'b.json', at: 2, bytes: 20 },
  { name: 'a.json', at: 1, bytes: 10 }
]

describe('the rolling backups in the storage pane', () => {
  it('shows what main keeps once mounted', async () => {
    const { shelf } = shelfOf([...COPIES], null)
    const { answer, unmount } = mountedIn(() => useBackupShelf(shelf))
    expect(answer.backups.value).toEqual([])
    await settle()
    expect(answer.backups.value).toEqual(COPIES)
    unmount()
  })

  it('prunes by age and shows what is left', async () => {
    const { shelf, asked } = shelfOf([...COPIES], null)
    const { answer, unmount } = mountedIn(() => useBackupShelf(shelf))
    await answer.prune(14)
    expect(asked).toEqual(['prune 14'])
    expect(answer.backups.value).toEqual([COPIES[0]])
    expect(answer.isBusy.value).toBe(false)
    unmount()
  })

  it('restores the one confirmed and says what came back', async () => {
    const { shelf, asked } = shelfOf([...COPIES], { diffs: 2, snippets: 3 })
    const { answer, unmount } = mountedIn(() => useBackupShelf(shelf))
    answer.confirming.value = 'a.json'
    await answer.restore('a.json')
    expect(asked).toEqual(['restore a.json'])
    expect(answer.restored.value).toEqual({ diffs: 2, snippets: 3 })
    expect(answer.confirming.value).toBe('')
    expect(answer.isBusy.value).toBe(false)
    unmount()
  })

  it('says nothing came back where main refused the restore', async () => {
    const { shelf } = shelfOf([...COPIES], null)
    const { answer, unmount } = mountedIn(() => useBackupShelf(shelf))
    answer.confirming.value = 'a.json'
    await answer.restore('a.json')
    expect(answer.restored.value).toBeNull()
    expect(answer.confirming.value).toBe('')
    unmount()
  })
})
