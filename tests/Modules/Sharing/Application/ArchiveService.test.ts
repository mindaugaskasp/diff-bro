import { describe, expect, it } from 'vitest'
import { ArchiveService } from '../../../../src/Modules/Sharing/Application/ArchiveService'
import { newIdentityKeys } from '../../../../src/Modules/Sharing/Infrastructure/Identity/newIdentityKeys'
import { vettingWith } from '../../../../src/Modules/Sharing/Infrastructure/Archive/vettingWith'
import { err } from '../../../../src/Shared/Kernel/err'
import { ok } from '../../../../src/Shared/Kernel/ok'
import type { Result } from '../../../../src/Shared/Kernel/Result'
import {
  type World,
  addresses,
  desktopOver,
  newWorld,
  rotationOver,
  shareFilesOver,
  storeOver,
  translate,
  trustOver,
  trustedPeer
} from './sharingWorld'

type Fields = Readonly<Record<string, unknown>>

interface Vault {
  readonly sealed: { bundle: Fields; passphrase: string }[]
  readonly zipped: { target: string; blob: string }[]
  opensTo: Result<Fields, string>
  target: string | null
}

const newVault = (): Vault => ({
  sealed: [],
  zipped: [],
  opensTo: err('wrong-passphrase'),
  target: '/out/b.zip'
})

function archiveOver(world: World, vault: Vault = newVault()): ArchiveService {
  const store = storeOver(world)
  return new ArchiveService({
    identity: store,
    rotation: rotationOver(world, store),
    trust: trustOver(world),
    archive: {
      sealConfig: (bundle, passphrase): Promise<string> => {
        vault.sealed.push({ bundle, passphrase })
        return Promise.resolve('sealed-blob')
      },
      openConfig: () => Promise.resolve(vault.opensTo),
      zipArchive: (blob): Result<string, string> => {
        const { target } = vault
        if (target === null) return err('no-backup-target')
        vault.zipped.push({ target, blob })
        return ok(target)
      }
    },
    vetting: vettingWith(addresses),
    files: shareFilesOver(world),
    desktop: desktopOver(world),
    translate
  })
}

const CONFIG = '/in/backup.diffbroconf'

function restoring(opensTo: Vault['opensTo']): { world: World; vault: Vault } {
  const world = { ...newWorld(), picked: CONFIG }
  world.texts.set(CONFIG, 'blob')
  return { world, vault: { ...newVault(), opensTo } }
}

describe('ArchiveService', () => {
  it('seals the identity and the trust store it reads itself, beside what a window sends', async () => {
    const world = { ...newWorld(), saved: '/out/b.diffbroconf' }
    world.trusted = [trustedPeer('Ana').entry]
    const vault = newVault()
    const bundle = { snippets: [1], settings: { theme: 'dim' }, identity: 'planted', extra: 1 }
    const told = await archiveOver(world, vault).backup(bundle, 'correct horse')
    expect(told).toEqual({ ok: true, value: { path: '/out/b.diffbroconf' } })
    expect(world.texts.get('/out/b.diffbroconf')).toBe('sealed-blob')
    expect(vault.sealed).toEqual([
      {
        passphrase: 'correct horse',
        bundle: {
          identity: await storeOver(world).identity(),
          trusted: world.trusted,
          snippets: [1],
          settings: { theme: 'dim' },
          vault: null,
          session: null
        }
      }
    ])
    expect(world.shown).toEqual([
      {
        title: 't:dialog.backupConfig',
        filterName: 't:fileFilter.configuration',
        extension: 'diffbroconf',
        defaultName: 'diffbro-config-backup.diffbroconf'
      }
    ])
  })

  it('seals a bundle that is nothing as one holding nothing', async () => {
    const world = { ...newWorld(), saved: '/out/b.diffbroconf' }
    const vault = newVault()
    await archiveOver(world, vault).backup(null, 'correct horse')
    expect(vault.sealed[0]?.bundle).toMatchObject({ snippets: null, settings: null, trusted: [] })
  })

  it.each([[''], [undefined], [7], ['seven!!']])(
    'asks for nothing under the passphrase %j',
    async (passphrase) => {
      const world = { ...newWorld(), saved: '/out/b.diffbroconf' }
      const archive = archiveOver(world)
      expect(await archive.backup({}, passphrase)).toEqual({ ok: false, error: 'bad-request' })
      expect(await archive.backupTo({}, passphrase)).toEqual({ ok: false, error: 'bad-request' })
      expect(world.shown).toEqual([])
    }
  )

  it('asks for nothing under a bundle that cannot be written as JSON', async () => {
    const world = { ...newWorld(), saved: '/out/b.diffbroconf' }
    const vault = newVault()
    const archive = archiveOver(world, vault)
    const looped: Record<string, unknown> = {}
    looped['vault'] = looped
    expect(await archive.backup(looped, 'correct horse')).toEqual({
      ok: false,
      error: 'bad-request'
    })
    expect(await archive.backupTo({ vault: 10n }, 'correct horse')).toEqual({
      ok: false,
      error: 'bad-request'
    })
    expect(world.shown).toEqual([])
    expect(vault.sealed).toEqual([])
  })

  it('makes no identity and seals nothing when the dialog is closed', async () => {
    const world = newWorld()
    const vault = newVault()
    expect(await archiveOver(world, vault).backup({}, 'correct horse')).toEqual({
      ok: false,
      error: 'cancelled'
    })
    expect(world.made).toBe(0)
    expect(vault.sealed).toEqual([])
  })

  it('zips the same seal at a path the terminal named', async () => {
    const world = newWorld()
    const vault = newVault()
    const archive = archiveOver(world, vault)
    expect(await archive.backupTo({ session: 's' }, 'correct horse')).toEqual({
      ok: true,
      value: { path: '/out/b.zip' }
    })
    expect(vault.zipped).toEqual([{ target: '/out/b.zip', blob: 'sealed-blob' }])
    expect(vault.sealed[0]?.bundle).toMatchObject({ session: 's' })
    vault.target = null
    expect(await archive.backupTo({}, 'correct horse')).toEqual({
      ok: false,
      error: 'no-backup-target'
    })
    expect(world.shown).toEqual([])
  })

  it('restores nothing when the dialog is closed, the file is gone or the passphrase is wrong', async () => {
    const closed = newWorld()
    expect(await archiveOver(closed).restore('pass')).toEqual({ ok: false, error: 'cancelled' })
    const gone = { ...newWorld(), picked: CONFIG }
    expect(await archiveOver(gone).restore('pass')).toEqual({
      ok: false,
      error: 'not-a-config-file'
    })
    const { world, vault } = restoring(err('wrong-passphrase'))
    expect(await archiveOver(world, vault).restore('x')).toEqual({
      ok: false,
      error: 'wrong-passphrase'
    })
    expect(world.shown[0]).toMatchObject({
      title: 't:dialog.restoreConfig',
      extension: 'diffbroconf'
    })
  })

  it('writes nothing of a backup that decrypts but does not pass vetting', async () => {
    const { world, vault } = restoring(
      ok({ identity: newIdentityKeys(), trusted: [{ fingerprint: 'ff', sign: 'no', box: 'no' }] })
    )
    const before = await storeOver(world).identity()
    const told = await archiveOver(world, vault).restore('pass')
    expect(told).toEqual({ ok: false, error: 'malformed' })
    expect(await storeOver(world).identity()).toEqual(before)
    expect(world.retired).toBeNull()
  })

  it('adopts the identity and replaces the trust store, handing the rest to the window', async () => {
    const restored = newIdentityKeys()
    const ana = trustedPeer('Ana')
    const parts = { identity: restored, trusted: [ana.entry], snippets: null, settings: { a: 1 } }
    const { world, vault } = restoring(ok({ ...parts, session: 'tabs' }))
    world.trusted = [trustedPeer('Old').entry]
    const previous = await storeOver(world).identity()
    expect(await archiveOver(world, vault).restore('pass')).toEqual({
      ok: true,
      value: { snippets: null, settings: { a: 1 }, vault: null, session: 'tabs' }
    })
    expect(await storeOver(world).identity()).toEqual(restored)
    expect(await storeOver(world).retiredKeys()).toEqual([previous])
    expect(world.trusted).toEqual([ana.entry])
  })

  it('keeps the identity and the trust store a backup does not carry', async () => {
    const { world, vault } = restoring(ok({ settings: null, session: 7 }))
    world.trusted = [trustedPeer('Ana').entry]
    const kept = [...world.trusted]
    const before = await storeOver(world).identity()
    expect(await archiveOver(world, vault).restore('pass')).toEqual({
      ok: true,
      value: { snippets: null, settings: null, vault: null, session: null }
    })
    expect(await storeOver(world).identity()).toEqual(before)
    expect(world.trusted).toEqual(kept)
  })
})
