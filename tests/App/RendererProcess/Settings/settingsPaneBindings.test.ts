import { afterEach, describe, expect, it, vi } from 'vitest'
import { backupShelf } from '../../../../src/App/RendererProcess/Backup/backupShelf'
import { folderPlaceOf } from '../../../../src/App/RendererProcess/Settings/folderPlaceOf'
import { gitTool } from '../../../../src/App/RendererProcess/Merge/gitTool'
import { logFolder } from '../../../../src/App/RendererProcess/ErrorLog/logFolder'

afterEach(() => {
  Reflect.deleteProperty(window, 'api')
})

const withMain = (api: Record<string, unknown>): void => {
  Reflect.set(window, 'api', api)
}

describe('where main says a folder is', () => {
  it('reads the folder and whether it is the default', () => {
    expect(folderPlaceOf({ dir: '/logs', isDefault: false })).toEqual({
      dir: '/logs',
      isDefault: false
    })
  })

  it('is null for an answer that names no folder', () => {
    expect(folderPlaceOf(null)).toBeNull()
    expect(folderPlaceOf({})).toBeNull()
    expect(folderPlaceOf({ dir: '/logs' })).toBeNull()
    expect(folderPlaceOf({ isDefault: true })).toBeNull()
  })
})

describe('the git tool switch, bound to main', () => {
  it('reads the status main answers', async () => {
    const status = { isAvailable: true, isRegistered: false, target: '/bin/diffbro-git' }
    withMain({ gitToolStatus: async () => Promise.resolve({ ok: true, value: status }) })
    await expect(gitTool.status()).resolves.toEqual(status)
    withMain({ gitToolStatus: async () => Promise.resolve({ ok: false, error: 'x' }) })
    await expect(gitTool.status()).resolves.toBeNull()
  })

  it('registers when turned on and unregisters when turned off', async () => {
    const asked: string[] = []
    withMain({
      registerGitTool: async () => {
        asked.push('register')
        return Promise.resolve({ ok: true, value: null })
      },
      unregisterGitTool: async () => {
        asked.push('unregister')
        return Promise.resolve({ ok: false, error: 'git-refused' })
      }
    })
    await expect(gitTool.turn(true)).resolves.toEqual({ ok: true, value: null })
    await expect(gitTool.turn(false)).resolves.toEqual({ ok: false, error: 'git-refused' })
    expect(asked).toEqual(['register', 'unregister'])
  })
})

describe('the log folder, bound to main', () => {
  it('asks main where the logs are', async () => {
    withMain({ logDirGet: async () => Promise.resolve({ dir: '/logs', isDefault: true }) })
    await expect(logFolder.place()).resolves.toEqual({ dir: '/logs', isDefault: true })
  })

  it('says whether a folder was picked', async () => {
    withMain({ logDirChoose: async () => Promise.resolve({ ok: true, dir: '/mine' }) })
    await expect(logFolder.choose()).resolves.toBe('moved')
    withMain({ logDirChoose: async () => Promise.resolve({ ok: false }) })
    await expect(logFolder.choose()).resolves.toBe('kept')
  })

  it('resets, reveals and deletes by asking main, naming no path', async () => {
    const reset = vi.fn(async () => Promise.resolve({ ok: true }))
    const reveal = vi.fn(async () => Promise.resolve())
    const clear = vi.fn(async () => Promise.resolve(true))
    withMain({ logDirReset: reset, revealLog: reveal, clearLog: clear })
    await logFolder.reset()
    logFolder.reveal()
    await logFolder.clear()
    expect(reset).toHaveBeenCalledWith()
    expect(reveal).toHaveBeenCalledWith()
    expect(clear).toHaveBeenCalledWith()
  })
})

describe('the backup shelf, bound to main', () => {
  it('reads the backups main keeps', async () => {
    const copies = [{ name: 'a.json', at: 1, bytes: 2 }]
    withMain({ listBackups: async () => Promise.resolve(copies) })
    await expect(backupShelf.readBackups()).resolves.toEqual(copies)
  })

  it('prunes by an age in days', async () => {
    const prune = vi.fn(async () => Promise.resolve({ ok: true }))
    withMain({ pruneBackups: prune })
    await backupShelf.prune(14)
    expect(prune).toHaveBeenCalledWith(14)
  })

  it('restores by name and answers what came back', async () => {
    const restore = vi.fn(async () => Promise.resolve({ ok: true, diffs: 1, snippets: 4 }))
    withMain({ restoreBackup: restore })
    await expect(backupShelf.restore('a.json')).resolves.toEqual({ diffs: 1, snippets: 4 })
    expect(restore).toHaveBeenCalledWith('a.json')
  })

  it('restarts the app through the relaunch a folder move ends in', async () => {
    const relaunch = vi.fn(async () => Promise.resolve({ ok: true }))
    withMain({ relaunch })
    await backupShelf.restart()
    expect(relaunch).toHaveBeenCalledOnce()
  })

  it('answers null for a restore main refused or answered oddly', async () => {
    withMain({ restoreBackup: async () => Promise.resolve({ ok: false, error: 'unreadable' }) })
    await expect(backupShelf.restore('a.json')).resolves.toBeNull()
    withMain({ restoreBackup: async () => Promise.resolve({ ok: true, diffs: 1 }) })
    await expect(backupShelf.restore('a.json')).resolves.toBeNull()
    withMain({ restoreBackup: async () => Promise.resolve({ ok: true, snippets: 1 }) })
    await expect(backupShelf.restore('a.json')).resolves.toBeNull()
  })
})
