import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  openSealedWith,
  pairingKeyText,
  parsePairingKey,
  ttlRefusal
} from '../../../src/Modules/Sharing/index'
import { newIdentity, trustedOf } from '../Sharing/sealingSubject'
import { call, closeLender, loadLender, nameMachine, openWindow, world } from './lenderSubject'

afterEach(closeLender)

const listener = (): void => undefined

const SECRET = { id: 's1', secret: true }

describe('what the LAN module is lent: Sharing', () => {
  it('passes each request to Sharing’s lender as it came', async () => {
    const lender = await loadLender()
    await call(lender, 'getIdentity')
    await call(lender, 'decryptionIdentities')
    await call(lender, 'readTrusted')
    await call(lender, 'storeTrusted', { sign: 's' }, 'ab', 'Ana')
    await call(lender, 'removeTrusted', 'ab')
    await call(lender, 'checkedTrustedName', 'ab', 'Ana')
    call(lender, 'onIdentityPersisted', listener)
    expect(world.asked).toEqual([
      ['getIdentity'],
      ['decryptionIdentities'],
      ['readTrusted'],
      ['storeTrusted', { sign: 's' }, 'ab', 'Ana'],
      ['removeTrusted', 'ab'],
      ['checkedTrustedName', 'ab', 'Ana'],
      ['onIdentityPersisted', listener]
    ])
  })

  it('lends Sharing’s own pairing text, sealing and lifetime check', async () => {
    const lender = await loadLender()
    const sender = newIdentity()
    const text = pairingKeyText(sender.pub)
    expect(call(lender, 'pairingKeyText', sender.pub)).toBe(text)
    expect(call(lender, 'parsePairingKey', text)).toEqual(parsePairingKey(text))
    const expired = { name: 'n', createdAt: Date.now(), expiresAt: Date.now() - 1, snapshot: {} }
    expect(call(lender, 'ttlError', expired)).toBe(ttlRefusal(expired))
  })

  it('lends Sharing’s sealing, which opens for its recipient', async () => {
    const lender = await loadLender()
    const [ana, ben] = [newIdentity(), newIdentity()]
    const entry = { name: 'n', createdAt: Date.now(), expiresAt: Date.now() + 60_000, snapshot: {} }
    const signer = { priv: ana.priv, fingerprint: ana.pub.fingerprint }
    const sealed = call(lender, 'sealEntry', entry, signer, [trustedOf(ben, 'Ben')])
    expect(call(lender, 'openSealedWith', sealed, [ben], [trustedOf(ana, 'Ana')])).toEqual(
      openSealedWith(sealed, [ben], [trustedOf(ana, 'Ana')])
    )
    expect(call(lender, 'openSealedWith', sealed, [ben], [trustedOf(ana, 'Ana')])).toMatchObject({
      ok: true,
      entry: { name: 'n' }
    })
  })
})

describe('what the LAN module is lent: the library', () => {
  it('knows a secret snippet by its id, in the snippet store alone', async () => {
    const lender = await loadLender()
    expect(call(lender, 'isSecretSnippet', 's1')).toBe(false)
    world.stores.set('vault', JSON.stringify({ entries: [SECRET] }))
    expect(call(lender, 'isSecretSnippet', 's1')).toBe(false)
    world.stores.set('snippets', JSON.stringify({ entries: [{ id: 's2' }, SECRET] }))
    expect(call(lender, 'isSecretSnippet', 's1')).toBe(true)
    expect(call(lender, 'isSecretSnippet', 's2')).toBe(false)
    expect(call(lender, 'isSecretSnippet', 's9')).toBe(false)
  })
})

describe('what the LAN module is lent: the machine', () => {
  it('keeps its files in the profile folder', async () => {
    const lender = await loadLender()
    expect(call(lender, 'profileFile', 'lan.json')).toBe(join('/profiles/jane', 'lan.json'))
  })

  it('reads the platform, the variables and the machine’s name as the OS has them', async () => {
    nameMachine('studio-mac')
    const lender = await loadLender()
    expect(lender['platform']).toBe(process.platform)
    expect(lender['env']).toBe(process.env)
    expect(call(lender, 'hostname')).toBe('studio-mac')
  })

  it('runs a program and answers what it wrote, or its failure', async () => {
    const lender = await loadLender()
    world.ran = { stdout: 'Studio\n' }
    await expect(call(lender, 'run', 'scutil', ['--get', 'ComputerName'])).resolves.toBe('Studio\n')
    world.ran = new Error('no such program')
    await expect(call(lender, 'run', 'scutil', [])).rejects.toThrow('no such program')
    expect(world.asked).toEqual([
      ['execFile', 'scutil', ['--get', 'ComputerName']],
      ['execFile', 'scutil', []]
    ])
  })
})

describe('what the LAN module is lent: Electron and the log', () => {
  it('reads the clipboard’s text', async () => {
    const lender = await loadLender()
    world.clipboardText = 'DIFFBRO-PAIR …'
    expect(call(lender, 'clipboardText')).toBe('DIFFBRO-PAIR …')
  })

  it('tells every window, with what it was handed', async () => {
    const lender = await loadLender()
    const first = openWindow()
    const second = openWindow()
    call(lender, 'tellWindows', 'lan:peers', [{ name: 'Ana' }])
    expect([first.webContents.sent, second.webContents.sent]).toEqual([
      [['lan:peers', [{ name: 'Ana' }]]],
      [['lan:peers', [{ name: 'Ana' }]]]
    ])
  })

  it('writes to the app’s log', async () => {
    const lender = await loadLender()
    call(lender, 'appendLog', { source: 'lan', message: 'listening' })
    expect(world.asked).toEqual([['appendLog', { source: 'lan', message: 'listening' }]])
  })
})
