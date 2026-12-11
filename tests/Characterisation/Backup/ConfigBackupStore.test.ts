import { beforeEach, describe, expect, it } from 'vitest'
import {
  type Bundle,
  backupStore,
  clearNotice,
  freshMachine,
  keepSession,
  keptSession,
  notice,
  relaunch,
  settings,
  sharing
} from './rendererSubject'

// Backs up and answers with the bundle that was handed to main.
async function archiveBundle(): Promise<Bundle> {
  const sent: Bundle[] = []
  sharing.onBackup((bundle) => {
    sent.push(bundle)
    return { ok: true, path: '/tmp/x' }
  })
  await backupStore().run('passphrase-long-enough')
  const [bundle] = sent
  if (!bundle) throw new Error('nothing was backed up')
  return bundle
}

beforeEach(() => {
  freshMachine()
})

describe('the configuration backup dialog', () => {
  it('opens on one half, and closes dropping a destination the terminal handed over', () => {
    const store = backupStore()
    expect(store.mode).toBeNull()
    store.pendingPath = '/tmp/out.zip'
    store.open('backup')
    expect(store.mode).toBe('backup')
    store.open('restore')
    expect(store.mode).toBe('restore')
    store.close()
    expect([store.mode, store.pendingPath]).toEqual([null, null])
  })
})

describe('backing up the configuration', () => {
  it('says nothing when the save dialog was cancelled', async () => {
    sharing.onBackup(() => ({ canceled: true }))
    clearNotice()
    await backupStore().run('passphrase')
    expect(notice()).toBeNull()
  })

  it('says it failed, with nothing of why', async () => {
    sharing.onBackup(() => ({ error: 'EACCES: permission denied' }))
    await backupStore().run('passphrase')
    expect(notice()).toBe('Backup failed.')
  })

  it('hands main the passphrase and says where the file went', async () => {
    const passphrases: unknown[] = []
    sharing.onBackup((_bundle, passphrase) => {
      passphrases.push(passphrase)
      return { ok: true, path: '/tmp/cfg.diffbroconf' }
    })
    await backupStore().run('correct horse')
    expect(passphrases).toEqual(['correct horse'])
    expect(notice()).toBe('Configuration backed up to /tmp/cfg.diffbroconf')
  })

  it('writes where the terminal said, and says so or says why not', async () => {
    const given: unknown[] = []
    sharing.onBackupTo((_bundle, passphrase, target) => {
      given.push([passphrase, target])
      return { ok: true, path: '/tmp/out.zip' }
    })
    expect(await backupStore().runTo('/tmp/out.zip', 'correct horse')).toEqual({
      ok: true,
      path: '/tmp/out.zip'
    })
    expect(given).toEqual([['correct horse', '/tmp/out.zip']])
    expect(notice()).toBe('Backed up to /tmp/out.zip')
    sharing.onBackupTo(() => ({ error: 'That file already exists.' }))
    await backupStore().runTo('/tmp/out.zip', 'correct horse')
    expect(notice()).toBe('That file already exists.')
    sharing.onBackupTo(() => ({}))
    await backupStore().runTo('/tmp/out.zip', 'correct horse')
    expect(notice()).toBe('Backup failed.')
  })

  // A backup is only worth having if restoring it puts you back where you were.
  it('carries every setting, not the theme alone', async () => {
    settings().setTheme('nord')
    settings().setLimit('maxExportHeightPx', 4000)
    settings().setAutoCloseOldest(true)
    settings().setShutterSound(false)
    expect((await archiveBundle()).settings).toMatchObject({
      theme: 'nord',
      maxExportHeightPx: 4000,
      autoCloseOldest: true,
      shutterSound: false
    })
  })

  it('carries the open comparisons, and the four parts it is made of', async () => {
    keepSession('{"version":1,"tabs":[]}')
    const bundle = await archiveBundle()
    expect(bundle['session']).toBe('{"version":1,"tabs":[]}')
    expect(Object.keys(bundle).toSorted()).toEqual(['session', 'settings', 'snippets', 'vault'])
  })
})

describe('restoring the configuration', () => {
  it('says nothing for a cancelled pick', async () => {
    sharing.onRestore(() => ({ canceled: true }))
    clearNotice()
    await backupStore().restore('passphrase')
    expect(notice()).toBeNull()
  })

  it('tells a wrong passphrase from a file that is not a backup', async () => {
    sharing.onRestore(() => ({ error: 'wrong-passphrase' }))
    await backupStore().restore('nope')
    expect(notice()).toBe('Wrong passphrase, or the file is corrupted.')
    sharing.onRestore(() => ({ error: 'not-a-config-file' }))
    await backupStore().restore('nope')
    expect(notice()).toBe('That file is not a Diff Bro configuration backup.')
    sharing.onRestore(() => ({ error: 'anything-else' }))
    await backupStore().restore('nope')
    expect(notice()).toBe('That file is not a Diff Bro configuration backup.')
  })

  it('hands main the passphrase, applies the theme and says it is done', async () => {
    const passphrases: unknown[] = []
    sharing.onRestore((passphrase) => {
      passphrases.push(passphrase)
      return { ok: true, snippets: null, settings: { theme: 'neon' } }
    })
    expect(settings().theme).toBe('light')
    await backupStore().restore('correct horse')
    expect(passphrases).toEqual(['correct horse'])
    expect(settings().theme).toBe('neon')
    expect(notice()).toBe('Configuration restored — identity keys and trusted hosts are updated.')
  })

  it('puts every setting back on a machine that has never seen them', async () => {
    settings().setTheme('nord')
    settings().setLimit('maxExportHeightPx', 6000)
    settings().setAutoCloseOldest(true)
    settings().setShutterSound(false)
    const bundle = await archiveBundle()
    freshMachine()
    expect([settings().maxExportHeightPx, settings().autoCloseOldest]).not.toEqual([6000, true])
    sharing.onRestore(() => ({ ok: true, settings: bundle.settings }))
    await backupStore().restore('passphrase')
    expect(settings()).toMatchObject({
      userTheme: 'nord',
      maxExportHeightPx: 6000,
      autoCloseOldest: true,
      shutterSound: false
    })
  })

  it('survives the relaunch after it', async () => {
    settings().setLimit('maxSnippetSizeKb', 512)
    const bundle = await archiveBundle()
    freshMachine()
    sharing.onRestore(() => ({ ok: true, settings: bundle.settings }))
    await backupStore().restore('passphrase')
    relaunch()
    expect(settings().maxSnippetSizeKb).toBe(512)
  })

  it('leaves the settings alone for a bundle whose settings are no object', async () => {
    settings().setTheme('nord')
    for (const wrong of [null, undefined, 'nope', 42]) {
      sharing.onRestore(() => ({ ok: true, settings: wrong }))
      await backupStore().restore('passphrase')
    }
    expect(settings().userTheme).toBe('nord')
  })

  // Kept, not applied live: replacing the comparisons on screen mid-restore is
  // not what "restore my backup" asked for.
  it('keeps the archived session for the next launch', async () => {
    keepSession('{"tabs":["a"]}')
    const bundle = await archiveBundle()
    keepSession('{"tabs":["different"]}')
    sharing.onRestore(() => ({ ok: true, session: bundle['session'] }))
    await backupStore().restore('passphrase')
    expect(keptSession()).toBe('{"tabs":["a"]}')
  })

  it('leaves the session alone when the archive carries none', async () => {
    keepSession('{"tabs":["mine"]}')
    sharing.onRestore(() => ({ ok: true, settings: { theme: 'neon' } }))
    await backupStore().restore('passphrase')
    expect(keptSession()).toBe('{"tabs":["mine"]}')
  })
})
