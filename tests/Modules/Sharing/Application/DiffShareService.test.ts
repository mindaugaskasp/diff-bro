import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { DiffShareService } from '../../../../src/Modules/Sharing/Application/DiffShareService'
import { sealing } from '../../../../src/Modules/Sharing/Infrastructure/Sealing/sealing'
import { createTranslator } from '../../../../src/Shared/I18n/createTranslator'
import {
  type World,
  desktopOver,
  newWorld,
  rotationOver,
  shareFilesOver,
  storeOver,
  translate,
  trustOver,
  trustedPeer
} from './sharingWorld'

const HOUR_MS = 60 * 60 * 1000
const WEEK_MS = 7 * 24 * HOUR_MS

const entryNow = (): { name: string; createdAt: number; expiresAt: number } => ({
  name: 'release notes',
  createdAt: Date.now() - 1000,
  expiresAt: Date.now() + HOUR_MS
})

function diffsOver(world: World): DiffShareService {
  return new DiffShareService({
    rotation: rotationOver(world),
    trust: trustOver(world),
    sealing,
    files: shareFilesOver(world),
    desktop: desktopOver(world),
    translate
  })
}

// A machine that trusts this one, with a file this one sealed for it.
async function receivedFile(sender: World): Promise<{ world: World; path: string }> {
  const identity = await storeOver(sender).identity()
  const world = newWorld()
  const own = await storeOver(world).identity()
  const { sign, box, fingerprint } = own.pub
  Object.assign(sender, {
    trusted: [{ fingerprint, label: 'Ben', sign, box }],
    saved: '/out/anything.diffbro'
  })
  const written = await diffsOver(sender).sealAndWrite({
    entry: entryNow(),
    fingerprints: fingerprint,
    identity
  })
  if (!written.ok) throw new Error('not written')
  world.texts.set(written.path, sender.texts.get(written.path) ?? '')
  world.trusted = [{ ...identity.pub, label: 'Ana' }]
  return { world, path: written.path }
}

describe('DiffShareService', () => {
  it('words the save dialog title by how many it is sealed for', () => {
    const english = createTranslator('en')
    expect(english('dialog.shareSealedDiff', 1)).toBe('Share diff (sealed for one recipient)')
    expect(english('dialog.shareSealedDiff', 3)).toBe('Share diff (sealed for 3 recipients)')
  })

  it('seals for trusted keys and writes under a name of its own, beside the one picked', async () => {
    const world = { ...newWorld(), saved: '/out/renamed-by-hand.diffbro' }
    const [ana, ben] = [trustedPeer('Ana'), trustedPeer('Ben')]
    world.trusted = [ana.entry, ben.entry]
    const identity = await storeOver(world).identity()
    const fingerprints = [
      ben.entry['fingerprint'],
      ana.entry['fingerprint'],
      ben.entry['fingerprint']
    ]
    const written = await diffsOver(world).sealAndWrite({
      entry: entryNow(),
      fingerprints,
      identity
    })
    expect(written).toMatchObject({ ok: true, recipients: [ben.entry, ana.entry] })
    const [[path, text] = ['', '']] = [...world.texts]
    expect(written).toMatchObject({ path })
    const ciphertext: unknown = Reflect.get(Object(JSON.parse(text)), 'ciphertext')
    const digest = createHash('sha256').update(String(ciphertext)).digest('hex')
    expect(path).toBe(`/out/${digest.slice(0, 32)}.diffbro`)
    expect(world.shown).toEqual([
      {
        title: 't:dialog.shareSealedDiff:2',
        filterName: 't:fileFilter.sharedDiff',
        extension: 'diffbro',
        defaultName: path.slice('/out/'.length)
      }
    ])
    expect(text).not.toContain('release notes')
  })

  it('titles the dialog for one recipient, and writes nothing when it is closed', async () => {
    const world = newWorld()
    const ana = trustedPeer('Ana')
    world.trusted = [ana.entry]
    const identity = await storeOver(world).identity()
    const sealable = { entry: entryNow(), fingerprints: ana.entry['fingerprint'], identity }
    expect(await diffsOver(world).sealAndWrite(sealable)).toEqual({ canceled: true })
    expect(world.shown).toMatchObject([{ title: 't:dialog.shareSealedDiff:1' }])
    expect(world.texts.size).toBe(0)
  })

  it.each([
    ['no one', (): unknown => []],
    ['a stranger', (): unknown => 'nobody'],
    ['a stranger beside a trusted key', (known: unknown): unknown => [known, 'nobody']]
  ])('seals nothing for %s: every recipient must be trusted', async (...[, wanted]) => {
    const world = { ...newWorld(), saved: '/out/x.diffbro' }
    const ana = trustedPeer('Ana')
    world.trusted = [ana.entry]
    const identity = await storeOver(world).identity()
    const fingerprints = wanted(ana.entry['fingerprint'])
    const sealable = { entry: entryNow(), fingerprints, identity }
    expect(await diffsOver(world).sealAndWrite(sealable)).toEqual({ error: 'unknown-recipient' })
    expect(world.shown).toEqual([])
  })

  it.each([
    ['one already over', { expiresAt: Date.now() - 1 }, 'expired'],
    ['one kept past a week', { expiresAt: Date.now() + WEEK_MS + HOUR_MS }, 'invalid-ttl'],
    ['one with no times', { createdAt: undefined }, 'invalid-ttl']
  ])('never signs %s', async (...[, times, refusal]) => {
    const world = { ...newWorld(), saved: '/out/x.diffbro' }
    const ana = trustedPeer('Ana')
    world.trusted = [ana.entry]
    const identity = await storeOver(world).identity()
    const sealable = {
      entry: { ...entryNow(), ...times },
      fingerprints: [ana.entry['fingerprint']],
      identity
    }
    expect(await diffsOver(world).sealAndWrite(sealable)).toEqual({ error: refusal })
    expect(world.shown).toEqual([])
  })

  it('opens a picked file from a trusted sender', async () => {
    const { world, path } = await receivedFile(newWorld())
    world.picked = path
    const opened = await diffsOver(world).pickedDiff()
    expect(opened).toMatchObject({ ok: true, from: 'Ana', entry: { name: 'release notes' } })
    expect(world.shown).toEqual([
      {
        title: 't:dialog.importSharedDiff',
        filterName: 't:fileFilter.sharedDiff',
        extension: 'diffbro'
      }
    ])
  })

  it('opens nothing when the dialog is closed', async () => {
    expect(await diffsOver(newWorld()).pickedDiff()).toBeNull()
  })

  it('opens a dropped file only when a window was handed its path', async () => {
    const { world, path } = await receivedFile(newWorld())
    expect(await diffsOver(world).droppedDiff(path)).toEqual({ error: 'not-permitted' })
    expect(await diffsOver(world).droppedDiff(7)).toEqual({ error: 'not-permitted' })
    world.readable.add(path)
    expect(await diffsOver(world).droppedDiff(path)).toMatchObject({ ok: true, from: 'Ana' })
  })

  it('opens with a key it rotated away from', async () => {
    const { world, path } = await receivedFile(newWorld())
    await rotationOver(world).rotate()
    world.readable.add(path)
    expect(await diffsOver(world).droppedDiff(path)).toMatchObject({ ok: true, from: 'Ana' })
  })

  it('signs with the new key after a rotation, which the old key cannot verify', async () => {
    const sender = { ...newWorld(), saved: '/out/x.diffbro' }
    const before = (await storeOver(sender).identity()).pub
    const receiver = newWorld()
    const own = (await storeOver(receiver).identity()).pub
    sender.trusted = [{ ...own, label: 'Ben' }]
    await rotationOver(sender).rotate()
    const identity = await storeOver(sender).identity()
    const after = identity.pub
    const sealable = { entry: entryNow(), fingerprints: own.fingerprint, identity }
    const written = await diffsOver(sender).sealAndWrite(sealable)
    if (!written.ok) throw new Error('not written')
    receiver.texts.set(written.path, sender.texts.get(written.path) ?? '')
    receiver.readable.add(written.path)
    const openedTrusting = async (signer: object): Promise<unknown> => {
      receiver.trusted = [{ ...signer, label: 'Ana' }]
      return diffsOver(receiver).droppedDiff(written.path)
    }

    expect(after.fingerprint).not.toBe(before.fingerprint)
    expect(await openedTrusting(before)).toEqual({
      error: 'unknown-signer',
      signer: after.fingerprint
    })
    // The old keys under the new fingerprint: refused before any signature is checked.
    expect(await openedTrusting({ ...before, fingerprint: after.fingerprint })).toEqual({
      error: 'bad-trusted-key',
      from: 'Ana'
    })
    expect(await openedTrusting(after)).toMatchObject({ ok: true, signer: after.fingerprint })
  })

  it('refuses a file that was renamed before any crypto runs on it', async () => {
    const { world, path } = await receivedFile(newWorld())
    const renamed = '/in/notes.diffbro'
    world.texts.set(renamed, world.texts.get(path) ?? '')
    world.readable.add(renamed)
    expect(await diffsOver(world).droppedDiff(renamed)).toEqual({ error: 'renamed' })
  })

  it.each([
    ['is missing', undefined],
    ['is no JSON', 'hello']
  ])('says a file that %s is not a share file', async (...[, text]) => {
    const world = newWorld()
    const path = '/in/x.diffbro'
    world.readable.add(path)
    if (text !== undefined) world.texts.set(path, text)
    expect(await diffsOver(world).droppedDiff(path)).toEqual({ error: 'not-a-share-file' })
  })

  it('leaves a file with no content to the opener to refuse, whatever its name', async () => {
    const world = newWorld()
    const path = '/in/x.diffbro'
    world.readable.add(path)
    world.texts.set(path, '{"format":"nope"}')
    const opened = await diffsOver(world).droppedDiff(path)
    expect(opened.ok).toBeUndefined()
    expect(opened).not.toEqual({ error: 'renamed' })
  })
})
