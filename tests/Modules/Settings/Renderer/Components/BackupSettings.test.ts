import { describe, expect, it } from 'vitest'
import BackupSettings from '../../../../../src/Modules/Settings/Renderer/Components/BackupSettings.vue'
import type { BackupCopy } from '../../../../../src/Modules/Settings/Domain/Backup/BackupCopy'
import { type Mounted, type PropsOf, mountComponent } from '../../../../Shared/Ui/mountComponent'
import { backupShelfOf } from './backupShelfOf'
import { settingsStoreOver } from './settingsStoreOver'

const DAY_MS = 86_400_000

const copyAged = (name: string, days: number): BackupCopy => ({
  name,
  at: Date.now() - days * DAY_MS,
  bytes: 1024
})

type Shown = Mounted<PropsOf<typeof BackupSettings>>

const buttonNamed = (shown: Shown, name: string): HTMLElement => {
  const found = shown.findAll('button').find((button) => button.textContent.trim() === name)
  if (!found) throw new Error(`no button named ${name}`)
  return found
}

const hints = (shown: Shown): string[] =>
  shown.findAll('p.setting-note').map((hint) => hint.textContent.trim())

describe('BackupSettings', () => {
  it('asks how often to back up while backups are on, and keeps the step picked', async () => {
    const { store } = settingsStoreOver({ autoBackup: true, autoBackupHours: 6 })
    const shown = mountComponent(BackupSettings, { store, shelf: backupShelfOf([]).shelf })
    const every = shown.find('select', HTMLSelectElement)
    expect([...every.options].map((option) => option.textContent.trim())).toEqual([
      'hour',
      '3 hours',
      '6 hours',
      '12 hours',
      'day'
    ])
    expect(every.selectedIndex).toBe(2)
    every.selectedIndex = 4
    every.dispatchEvent(new Event('change'))
    await shown.settle()
    expect(store.autoBackupHours).toBe(24)
    expect(hints(shown)[0]).toBe('No backups yet.')
  })

  it('hides the step once backups are turned off, and says none was taken', async () => {
    const { store } = settingsStoreOver({ autoBackup: true })
    const shown = mountComponent(BackupSettings, { store, shelf: backupShelfOf([]).shelf })
    shown.find('input[type="checkbox"]').click()
    await shown.settle()
    expect(store.autoBackup).toBe(false)
    expect(shown.findAll('select')).toHaveLength(0)
    expect(hints(shown)).toEqual(['No backups yet.'])
    expect(shown.findAll('.prune')).toHaveLength(0)
  })

  it('says when the last backup was taken, and deletes those older than the age picked', async () => {
    const { store } = settingsStoreOver({ autoBackup: false })
    const main = backupShelfOf([copyAged('new', 1), copyAged('old', 10), copyAged('older', 20)])
    const shown = mountComponent(BackupSettings, { store, shelf: main.shelf })
    await shown.settle()
    expect(hints(shown)).toEqual(['Last backup 1d ago · 3 kept · 3.0 KB on disk.'])
    expect(shown.find('.prune .seg-label').textContent).toBe('Delete backups older than')
    expect(buttonNamed(shown, 'Delete 2 backups (2.0 KB)').hasAttribute('disabled')).toBe(false)
    expect(shown.findAll('.prune-none')).toEqual([])
    buttonNamed(shown, '2 weeks').click()
    await shown.settle()
    buttonNamed(shown, 'Delete 1 backup (1.0 KB)').click()
    await shown.settle()
    expect(main.asked).toEqual(['prune 14'])
    expect(shown.find('.prune-none').textContent.trim()).toBe('Nothing that old')
    expect(shown.findAll('.prune .btn')).toEqual([])
  })

  it('says a backup taken this minute was taken just now', async () => {
    const { store } = settingsStoreOver({ autoBackup: false })
    const main = backupShelfOf([{ name: 'fresh', at: Date.now() - 5000, bytes: 1024 }])
    const shown = mountComponent(BackupSettings, { store, shelf: main.shelf })
    await shown.settle()
    expect(hints(shown)).toEqual(['Last backup just now · 1 kept · 1.0 KB on disk.'])
    expect(buttonNamed(shown, 'Restore the one from just now').hasAttribute('disabled')).toBe(false)
  })

  it('restores a backup only once the reader confirms, and says what came back', async () => {
    const { store } = settingsStoreOver({ autoBackup: false })
    const main = backupShelfOf([copyAged('only', 2)])
    const shown = mountComponent(BackupSettings, { store, shelf: main.shelf })
    await shown.settle()
    buttonNamed(shown, 'Restore 2d ago').click()
    await shown.settle()
    expect(shown.find('.warn').textContent).toContain('Restoring replaces your snippets')
    buttonNamed(shown, 'Cancel').click()
    await shown.settle()
    expect(shown.findAll('.warn')).toHaveLength(0)
    buttonNamed(shown, 'Restore 2d ago').click()
    await shown.settle()
    buttonNamed(shown, 'Replace them').click()
    await shown.settle()
    expect(main.asked).toEqual(['restore only'])
    expect(hints(shown)).toContain('Restored 2 diffs and 3 snippets. Restart Diff Bro to see them.')
    buttonNamed(shown, 'Restart now').click()
    expect(main.asked).toEqual(['restore only', 'restart'])
  })

  it('says nothing came back where main refused the restore', async () => {
    const { store } = settingsStoreOver({ autoBackup: false })
    const shown = mountComponent(BackupSettings, {
      store,
      shelf: backupShelfOf([copyAged('only', 2)], null).shelf
    })
    await shown.settle()
    buttonNamed(shown, 'Restore 2d ago').click()
    await shown.settle()
    buttonNamed(shown, 'Replace them').click()
    await shown.settle()
    expect(hints(shown).some((hint) => hint.startsWith('Restored'))).toBe(false)
    expect(shown.findAll('.warn')).toHaveLength(0)
  })
})
