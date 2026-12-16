import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  writeFileSync
} from 'node:fs'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { type Sharing, newProfile, openSharing, removeProfile } from './glueSubject'
import {
  type Identity,
  KEY_FORMAT,
  newIdentity,
  openedBy,
  sealedFor,
  shareFilename,
  trustedOf
} from './sealingSubject'

const HOUR_MS = 3_600_000
const WEEK_MS = 7 * 24 * HOUR_MS
const world = { profile: '' }
const ana = newIdentity()
const ben = newIdentity()
const keyOf = (identity: Identity): object => ({
  format: KEY_FORMAT,
  sign: identity.pub.sign,
  box: identity.pub.box
})
const fresh = (): Promise<Sharing> => openSharing(world.profile)
const entryNow = (): {
  name: string
  createdAt: number
  expiresAt: number
  snapshot: object
  tags: string[]
} => ({
  name: 'release notes',
  createdAt: Date.now() - 1000,
  expiresAt: Date.now() + HOUR_MS,
  snapshot: { mode: 'paste', pasteLeft: 'secret left', pasteRight: 'secret right' },
  tags: ['release']
})

async function ownIdentity(sharing: Sharing): Promise<Identity> {
  const identity = await sharing.identity()
  if ('refusal' in identity) throw new Error(identity.refusal)
  return identity
}

// An app that trusts Ana and Ben, with a place for a sealed file to go.
async function trusting(): Promise<Sharing> {
  const sharing = await fresh()
  await sharing.trustKey(keyOf(ana), 'Ana')
  await sharing.trustKey(keyOf(ben), 'Ben')
  sharing.script.savePath = join(world.profile, 'out', 'typed-name.diffbro')
  mkdirSync(join(world.profile, 'out'), { recursive: true })
  return sharing
}

// A sealed file from Ana to this app, on disk under the name its content gives.
async function receivedFile(sharing: Sharing, entry: object = entryNow()): Promise<string> {
  const self = await ownIdentity(sharing)
  const file = sealedFor(entry, ana, trustedOf(self, 'Me'))
  const path = sharing.fileAt(shareFilename(file))
  writeFileSync(path, JSON.stringify(file, null, 2))
  return path
}

beforeEach(() => {
  world.profile = newProfile()
})
afterEach(() => {
  removeProfile(world.profile)
})

describe('a diff that must not be sealed', () => {
  it.each([
    ['someone who is not trusted', ['ff']],
    ['a list where one is not trusted', [ana.pub.fingerprint, 'ff']],
    ['nobody', []]
  ])('is refused for %s, before any dialog', async (_what, fingerprints) => {
    const sharing = await trusting()
    expect(await sharing.exportDiff(entryNow(), fingerprints)).toEqual({
      refusal: 'unknown-recipient'
    })
    expect(sharing.script.dialogs).toEqual([])
    expect(readdirSync(join(world.profile, 'out'))).toEqual([])
  })

  it.each([
    [
      'one that has expired',
      { createdAt: Date.now() - 2 * HOUR_MS, expiresAt: Date.now() - 1 },
      'expired'
    ],
    [
      'one lasting over a week',
      { createdAt: Date.now(), expiresAt: Date.now() + WEEK_MS + HOUR_MS },
      'invalid-ttl'
    ],
    ['one with no times', { createdAt: undefined, expiresAt: undefined }, 'invalid-ttl']
  ])(
    'is refused for %s: nothing is signed that an opener would refuse',
    async (_what, times, refusal) => {
      const sharing = await trusting()
      expect(await sharing.exportDiff({ ...entryNow(), ...times }, [ana.pub.fingerprint])).toEqual({
        refusal
      })
      expect(sharing.script.dialogs).toEqual([])
    }
  )

  it('leaves nothing behind when the save dialog is closed', async () => {
    const sharing = await trusting()
    sharing.script.savePath = null
    expect(await sharing.exportDiff(entryNow(), [ana.pub.fingerprint])).toEqual({
      isCancelled: true
    })
    expect(readdirSync(join(world.profile, 'out'))).toEqual([])
  })
})

describe('sealing a diff for others', () => {
  it('writes it in the folder chosen, under the name its content gives, not the one typed', async () => {
    const sharing = await trusting()
    const entry = entryNow()
    const answer = await sharing.exportDiff(entry, [ana.pub.fingerprint])
    const [name] = readdirSync(join(world.profile, 'out'))
    expect(name).toMatch(/^[0-9a-f]{32}\.diffbro$/)
    expect(answer).toEqual({ path: join(world.profile, 'out', name ?? ''), to: 'Ana' })
    const text = readFileSync(String(answer['path']), 'utf8')
    const file: unknown = JSON.parse(text)
    expect(text).toBe(JSON.stringify(file, null, 2))
    expect(shareFilename(file)).toBe(name)
    expect(text).not.toContain('secret left')
    expect(sharing.script.dialogs[0]).toMatchObject({
      defaultPath: name,
      filters: [{ extensions: ['diffbro'] }]
    })
  })

  it('signs as this machine, for exactly who was named, each named once', async () => {
    const sharing = await trusting()
    const self = await ownIdentity(sharing)
    const entry = entryNow()
    const wanted = [ben.pub.fingerprint, ana.pub.fingerprint, ben.pub.fingerprint]
    const answer = await sharing.exportDiff(entry, wanted)
    expect(answer['to']).toBe('Ben, Ana')
    const file: unknown = JSON.parse(readFileSync(String(answer['path']), 'utf8'))
    const opened = { entry, from: 'Sender', signer: self.pub.fingerprint }
    expect(openedBy(file, ana, [trustedOf(self, 'Sender')])).toEqual(opened)
    expect(openedBy(file, ben, [trustedOf(self, 'Sender')])).toEqual(opened)
    expect(openedBy(file, newIdentity(), [trustedOf(self, 'Sender')])).toEqual({
      refusal: 'not-for-you'
    })
  })

  it('takes one fingerprint on its own, and says in the dialog how many it is for', async () => {
    const sharing = await trusting()
    await sharing.exportDiff(entryNow(), ana.pub.fingerprint)
    await sharing.exportDiff(entryNow(), [ana.pub.fingerprint, ben.pub.fingerprint])
    expect(sharing.script.dialogs.map((dialog) => dialog['title'])).toEqual([
      'Share diff (sealed for one recipient)',
      'Share diff (sealed for 2 recipients)'
    ])
  })
})

describe('a sealed file that must not be imported', () => {
  it('is refused from a path a window was never handed', async () => {
    const sharing = await trusting()
    const path = await receivedFile(sharing)
    expect(await sharing.importDiffAt(path)).toEqual({ refusal: 'not-permitted' })
    expect(await sharing.importDiffAt(undefined)).toEqual({ refusal: 'not-permitted' })
  })

  it('is refused once it has been renamed', async () => {
    const sharing = await trusting()
    const path = await receivedFile(sharing)
    const renamed = join(dirname(path), 'from-ana.diffbro')
    renameSync(path, renamed)
    sharing.script.openPath = renamed
    expect(await sharing.importDiff()).toEqual({ refusal: 'renamed' })
  })

  it.each([
    ['is not there', null],
    ['is not JSON', 'not json'],
    ['holds JSON that is no sealed file', '{"format":"diffbro-share/4"}'],
    ['holds null', 'null']
  ])('is refused as no share file when it %s', async (_what, text) => {
    const sharing = await trusting()
    const path = sharing.fileAt('odd.diffbro')
    if (text !== null) writeFileSync(path, text)
    sharing.script.openPath = path
    expect(await sharing.importDiff()).toEqual({ refusal: 'not-a-share-file' })
  })

  it('is refused from a sender who is not trusted, by the key that signed it', async () => {
    const sharing = await fresh()
    sharing.script.openPath = await receivedFile(sharing)
    expect(await sharing.importDiff()).toEqual({
      refusal: 'unknown-signer',
      signer: ana.pub.fingerprint
    })
  })

  it('is refused once it has expired, naming the sender', async () => {
    const sharing = await trusting()
    const expired = {
      ...entryNow(),
      createdAt: Date.now() - 2 * HOUR_MS,
      expiresAt: Date.now() - 1
    }
    sharing.script.openPath = await receivedFile(sharing, expired)
    expect(await sharing.importDiff()).toEqual({ refusal: 'expired', from: 'Ana' })
  })

  it('is refused when it was sealed for someone else', async () => {
    const sharing = await trusting()
    const file = sealedFor(entryNow(), ana, trustedOf(ben, 'Ben'))
    const path = sharing.fileAt(shareFilename(file))
    writeFileSync(path, JSON.stringify(file))
    sharing.script.openPath = path
    expect(await sharing.importDiff()).toEqual({ refusal: 'not-for-you' })
  })
})

describe('importing a sealed file', () => {
  it('opens a picked file as the diff, who sent it and which key signed it', async () => {
    const sharing = await trusting()
    const entry = entryNow()
    sharing.script.openPath = await receivedFile(sharing, entry)
    expect(await sharing.importDiff()).toEqual({ entry, from: 'Ana', signer: ana.pub.fingerprint })
    expect(sharing.script.dialogs.at(-1)).toMatchObject({
      properties: ['openFile'],
      filters: [{ extensions: ['diffbro'] }]
    })
  })

  it('answers that the picker was closed', async () => {
    expect(await (await trusting()).importDiff()).toEqual({ isCancelled: true })
  })

  it('opens a dropped file the same way, once a window was handed its path', async () => {
    const sharing = await trusting()
    const entry = entryNow()
    const path = await receivedFile(sharing, entry)
    sharing.script.readable.add(path)
    expect(await sharing.importDiffAt(path)).toEqual({
      entry,
      from: 'Ana',
      signer: ana.pub.fingerprint
    })
  })

  it('still opens a file sealed to a key that has since been rotated away', async () => {
    const sharing = await trusting()
    const entry = entryNow()
    sharing.script.openPath = await receivedFile(sharing, entry)
    await sharing.rotate()
    expect(await sharing.importDiff()).toMatchObject({ entry, from: 'Ana' })
    await sharing.destroyRetired()
    expect(await sharing.importDiff()).toEqual({ refusal: 'not-for-you' })
  })
})

describe('the configuration archive', () => {
  const bundle = {
    snippets: { snippets: [] },
    settings: { theme: 'nord' },
    vault: { diffs: [] },
    session: 'sealed-session'
  }

  it.each([
    ['no passphrase', undefined],
    ['an empty passphrase', ''],
    ['a passphrase that is not text', 7]
  ])('is not sealed with %s, and nothing is asked', async (_what, passphrase) => {
    const sharing = await trusting()
    expect(await sharing.backupConfig(bundle, passphrase)).toEqual({ refusal: 'bad-request' })
    expect(await sharing.backupConfigTo(bundle, passphrase, '/out.zip')).toEqual({
      refusal: 'bad-request'
    })
    expect(sharing.script.dialogs).toEqual([])
    expect(sharing.script.sealedConfigs).toEqual([])
  })

  it('carries this machine’s identity and trust store, read in main, never taken from a window', async () => {
    const sharing = await trusting()
    const self = await ownIdentity(sharing)
    const path = sharing.fileAt('backup.diffbroconf')
    sharing.script.savePath = path
    const forged = { ...bundle, identity: ana, trusted: [] }
    expect(await sharing.backupConfig(forged, 'correct horse')).toEqual({ path })
    expect(readFileSync(path, 'utf8')).toBe('sealed-config-blob')
    expect(sharing.script.sealedConfigs).toEqual([
      {
        bundle: { ...bundle, identity: self, trusted: await sharing.trustStore() },
        passphrase: 'correct horse'
      }
    ])
    expect(sharing.script.dialogs.at(-1)).toMatchObject({
      defaultPath: 'diffbro-config-backup.diffbroconf',
      filters: [{ extensions: ['diffbroconf'] }]
    })
  })

  it('carries nothing for the parts a window did not give', async () => {
    const sharing = await trusting()
    sharing.script.savePath = sharing.fileAt('backup.diffbroconf')
    await sharing.backupConfig(null, 'correct horse')
    expect(sharing.script.sealedConfigs[0]?.bundle).toMatchObject({
      snippets: null,
      settings: null,
      vault: null,
      session: null
    })
  })

  it('writes nothing when the dialog is closed', async () => {
    const sharing = await trusting()
    sharing.script.savePath = null
    expect(await sharing.backupConfig(bundle, 'correct horse')).toEqual({ isCancelled: true })
    expect(sharing.script.sealedConfigs).toEqual([])
  })

  it('goes to a path the terminal named as a zip, when the Backup module takes the path', async () => {
    const sharing = await trusting()
    expect(await sharing.backupConfigTo(bundle, 'correct horse', '/out/backup.zip')).toEqual({
      path: '/out/backup.zip'
    })
    expect(sharing.script.zipped).toEqual([
      { target: '/out/backup.zip', blob: 'sealed-config-blob' }
    ])
    expect(await sharing.backupConfigTo(bundle, 'correct horse', '/out/backup.txt')).toEqual({
      refusal: 'bad-target'
    })
    expect(await sharing.backupConfigTo(bundle, 'correct horse', '')).toEqual({
      refusal: 'no-backup-target'
    })
    expect(await sharing.backupConfigTo(bundle, 'correct horse', 7)).toEqual({
      refusal: 'no-backup-target'
    })
    expect(sharing.script.zipped).toHaveLength(2)
    expect(sharing.script.dialogs).toEqual([])
  })
})

// An app with an archive picked, and what the Backup module opens it to.
async function restoring(opensTo: object): Promise<Sharing> {
  const sharing = await trusting()
  const path = sharing.fileAt('backup.diffbroconf')
  writeFileSync(path, 'sealed-config-blob')
  Object.assign(sharing.script, { openPath: path, opensTo })
  return sharing
}

describe('restoring a configuration archive', () => {
  it('answers that the picker was closed', async () => {
    expect(await (await trusting()).restoreConfig('correct horse')).toEqual({ isCancelled: true })
  })

  it('refuses a file that cannot be read', async () => {
    const sharing = await trusting()
    sharing.script.openPath = sharing.fileAt('missing.diffbroconf')
    expect(await sharing.restoreConfig('correct horse')).toEqual({ refusal: 'not-a-config-file' })
  })

  it('refuses by the reason the Backup module gives for not opening it', async () => {
    const sharing = await restoring({ ok: false, error: 'wrong-passphrase' })
    expect(await sharing.restoreConfig('wrong')).toEqual({ refusal: 'wrong-passphrase' })
  })

  it.each([
    [
      'an identity whose public half states another fingerprint',
      { identity: { priv: ana.priv, pub: { ...ana.pub, fingerprint: ben.pub.fingerprint } } }
    ],
    [
      'an identity with no private signing key',
      { identity: { priv: { box: ana.priv.box }, pub: ana.pub } }
    ],
    [
      'a trusted key that is not one',
      { trusted: [{ fingerprint: 'ff', label: 'x', sign: 'no', box: 'no' }] }
    ],
    ['a vault bundle that is not one', { vault: 'vault' }]
  ])('writes nothing of an archive holding %s', async (_what, parts) => {
    const sharing = await restoring({ ok: true, value: parts })
    const before = [await ownIdentity(sharing), await sharing.trustStore()]
    expect(await sharing.restoreConfig('correct horse')).toEqual({ refusal: 'malformed' })
    expect([await ownIdentity(sharing), await sharing.trustStore()]).toEqual(before)
    expect(await sharing.retiredCount()).toBe(0)
  })

  it('takes the archive’s identity, keeping the one it replaces to open with', async () => {
    const restored = newIdentity()
    const sharing = await restoring({ ok: true, value: { identity: restored } })
    const previous = await ownIdentity(sharing)
    const changes = sharing.script.identityChanges
    expect(await sharing.restoreConfig('correct horse')).toEqual({
      snippets: null,
      settings: null,
      vault: null,
      session: null
    })
    expect(await sharing.identity()).toEqual(restored)
    expect(await sharing.decryptionIdentities()).toEqual([restored, previous])
    expect(sharing.script.identityChanges).toBe(changes + 1)
  })

  // The public keys are taken from the private ones when the identity is next read.
  it('takes an identity whose private half is not the public half’s, by its private keys', async () => {
    const mixed = { priv: ana.priv, pub: ben.pub }
    const sharing = await restoring({ ok: true, value: { identity: mixed } })
    await sharing.restoreConfig('correct horse')
    const { sign, box, fingerprint } = ana.pub
    expect(await sharing.identity()).toEqual({
      priv: ana.priv,
      pub: { ...ben.pub, sign, box, fingerprint }
    })
  })

  it('retires nothing when the archive holds the identity already in use', async () => {
    const sharing = await trusting()
    const mine = await ownIdentity(sharing)
    const again = await restoring({ ok: true, value: { identity: mine } })
    await again.restoreConfig('correct horse')
    expect(await again.retiredCount()).toBe(0)
  })

  it('replaces the trust store with the archive’s, an address kept only when it is one', async () => {
    const cyKey = { ...trustedOf(newIdentity(), 'Cy'), email: 'cy@example.com' }
    const odd = { ...trustedOf(ben, 'Ben'), email: 'ben@example.com\nBcc: eve@example.com' }
    const sharing = await restoring({ ok: true, value: { trusted: [cyKey, odd] } })
    await sharing.restoreConfig('correct horse')
    expect(await sharing.trustStore()).toEqual([cyKey, trustedOf(ben, 'Ben')])
  })

  it('leaves the identity and the trust store alone when the archive holds neither', async () => {
    const sharing = await restoring({ ok: true, value: {} })
    const before = [await ownIdentity(sharing), await sharing.trustStore()]
    await sharing.restoreConfig('correct horse')
    expect([await ownIdentity(sharing), await sharing.trustStore()]).toEqual(before)
  })

  it('hands a window the parts that are its to apply, the vault bundle vetted', async () => {
    const parts = {
      snippets: { snippets: [] },
      settings: { theme: 'nord' },
      vault: { diffs: [] },
      session: 'sealed'
    }
    const sharing = await restoring({ ok: true, value: parts })
    expect(await sharing.restoreConfig('correct horse')).toEqual(parts)
  })

  it('hands on no session that is not text', async () => {
    const sharing = await restoring({ ok: true, value: { session: { tabs: [] } } })
    expect(await sharing.restoreConfig('correct horse')).toMatchObject({ session: null })
  })

  it('refuses snippets the snippet check refuses, before anything is written', async () => {
    const sharing = await restoring({
      ok: true,
      value: { snippets: { snippets: [{ name: 7 }] }, identity: newIdentity() }
    })
    const before = await ownIdentity(sharing)
    expect(await sharing.restoreConfig('correct horse')).toEqual({ refusal: 'malformed' })
    expect(await ownIdentity(sharing)).toEqual(before)
    expect(existsSync(sharing.fileAt('retired-keys.key'))).toBe(false)
  })
})
