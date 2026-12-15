import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { type Lender, newProfile, openLender, removeProfile, world } from './lenderSubject'
import { KEY_FORMAT, newIdentity } from './sealingSubject'

const HOUR_MS = 3_600_000
const ana = newIdentity()
const anaKey = { format: KEY_FORMAT, sign: ana.pub.sign, box: ana.pub.box }

let profile = ''
let lender: Lender
let ask: (channel: string, request?: Record<string, unknown>) => Promise<unknown>

beforeEach(async () => {
  profile = newProfile()
  ;({ lender, ask } = await openLender(profile))
})

afterEach(() => {
  removeProfile(profile)
})

const entryNow = (): Record<string, unknown> => ({
  name: 'notes',
  createdAt: Date.now() - 1000,
  expiresAt: Date.now() + HOUR_MS,
  snapshot: { mode: 'paste', pasteLeft: 'l', pasteRight: 'r' },
  tags: []
})

describe('the trust store, under the names the LAN and mail lenders use', () => {
  it('keeps a key under the fingerprint when it is given no name', async () => {
    await lender.storeTrusted(anaKey, ana.pub.fingerprint, '')
    expect((await lender.readTrusted()).map((key) => key['label'])).toEqual([ana.pub.fingerprint])
  })

  it('keeps a key under the name it is given', async () => {
    await lender.storeTrusted(anaKey, ana.pub.fingerprint, 'Ana')
    expect((await lender.readTrusted()).map((key) => key['label'])).toEqual(['Ana'])
  })

  it('answers removing a key as ok, or as an unknown recipient when there was none', async () => {
    await lender.storeTrusted(anaKey, ana.pub.fingerprint, 'Ana')
    expect(await lender.removeTrusted(ana.pub.fingerprint)).toEqual({ ok: true })
    expect(await lender.removeTrusted(ana.pub.fingerprint)).toEqual({
      ok: false,
      error: 'unknown-recipient'
    })
  })

  it('tidies a name, or says why it is taken', async () => {
    await lender.storeTrusted(anaKey, ana.pub.fingerprint, 'Ana')
    expect(await lender.checkedTrustedName('ff', '  Ben  ')).toEqual({ label: 'Ben' })
    expect(Object.keys(await lender.checkedTrustedName('ff', 'Ana'))).toEqual(['error'])
  })

  it('names the public key, and the file it goes in', async () => {
    const named = await lender.pubWithLabel('Laptop')
    const own = await lender.getIdentity()
    expect(named).toMatchObject({ label: 'Laptop' })
    expect(own).toMatchObject({ pub: { fingerprint: named['fingerprint'] } })
    expect(lender.keyFileBasename('Laptop', 'ab12')).toMatch(/\.diffbrokey$/)
  })
})

describe('sealing for recipients, as the mail lender asks', () => {
  it('seals for the recipients it names, and writes where the person chooses', async () => {
    await lender.storeTrusted(anaKey, ana.pub.fingerprint, 'Ana')
    mkdirSync(join(profile, 'out'))
    world.picked = { canceled: false, filePath: join(profile, 'out', 'x.diffbro') }
    const identity = await lender.getIdentity()
    const written = await lender.sealAndWrite({
      entry: entryNow(),
      recipientFps: [ana.pub.fingerprint],
      identity
    })
    expect(written).toMatchObject({ ok: true, recipients: [{ fingerprint: ana.pub.fingerprint }] })
  })

  it('refuses a recipient it does not trust', async () => {
    const identity = await lender.getIdentity()
    expect(
      await lender.sealAndWrite({ entry: entryNow(), recipientFps: ['ff'], identity })
    ).toEqual({ error: 'unknown-recipient' })
  })

  it('writes nothing when the person cancels, whatever path came with it, or names none', async () => {
    await lender.storeTrusted(anaKey, ana.pub.fingerprint, 'Ana')
    const identity = await lender.getIdentity()
    const request = { entry: entryNow(), recipientFps: [ana.pub.fingerprint], identity }
    world.picked = { canceled: true, filePath: join(profile, 'x.diffbro') }
    expect(await lender.sealAndWrite(request)).toEqual({ canceled: true })
    world.picked = { canceled: false, filePath: '' }
    expect(await lender.sealAndWrite(request)).toEqual({ canceled: true })
  })
})

describe('the open dialog, as the module is lent it', () => {
  it('reads nothing when the person cancels, whatever paths came with it, or picks none', async () => {
    world.picked = { canceled: true, filePaths: [join(profile, 'a.diffbrokey')] }
    expect(await ask('share:addTrustedKey')).toMatchObject({ ok: false, error: 'cancelled' })
    world.picked = { canceled: false, filePaths: [] }
    expect(await ask('share:addTrustedKey')).toMatchObject({ ok: false, error: 'cancelled' })
    expect(world.dialogs).toHaveLength(2)
    expect(world.dialogs.every((given) => given.length === 1)).toBe(true)
  })
})
