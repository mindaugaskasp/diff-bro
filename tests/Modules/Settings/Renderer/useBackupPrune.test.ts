import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import type { BackupCopy } from '../../../../src/Modules/Settings/Domain/Backup/BackupCopy'
import { useBackupPrune } from '../../../../src/Modules/Settings/Renderer/useBackupPrune'

const NOW = Date.UTC(2026, 11, 13)
const DAY = 86_400_000
const copyOf = (name: string, daysOld: number, bytes: number): BackupCopy => ({
  name,
  at: NOW - daysOld * DAY,
  bytes
})

describe('what a prune of old backups would give back', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('offers a week and two weeks, a week first', () => {
    const prune = useBackupPrune(ref([]))
    expect(prune.age.value).toBe('7')
    expect(prune.ages.value).toEqual([
      { id: '7', label: '1 week' },
      { id: '14', label: '2 weeks' }
    ])
  })

  it('counts every byte the backups hold', () => {
    const prune = useBackupPrune(ref([copyOf('a', 1, 1000), copyOf('b', 9, 24)]))
    expect(prune.usedBytes.value).toBe(1024)
  })

  it('names the backups older than the age picked, and follows the pick', () => {
    const prune = useBackupPrune(
      ref([copyOf('new', 1, 10), copyOf('mid', 10, 20), copyOf('old', 20, 30)])
    )
    expect(prune.stale.value.map((copy) => copy.name)).toEqual(['mid', 'old'])
    prune.age.value = '14'
    expect(prune.stale.value.map((copy) => copy.name)).toEqual(['old'])
  })

  it('says nothing is that old rather than offering a delete of nothing', () => {
    const prune = useBackupPrune(ref([copyOf('new', 1, 10)]))
    expect(prune.pruneLabel.value).toBe('Nothing that old')
  })

  it('names how many a prune deletes and the space it frees', () => {
    const prune = useBackupPrune(ref([copyOf('one', 8, 2048)]))
    expect(prune.pruneLabel.value).toBe('Delete 1 backup (2.0 KB)')
    const more = useBackupPrune(ref([copyOf('one', 8, 1024), copyOf('two', 9, 1024)]))
    expect(more.pruneLabel.value).toBe('Delete 2 backups (2.0 KB)')
  })
})
