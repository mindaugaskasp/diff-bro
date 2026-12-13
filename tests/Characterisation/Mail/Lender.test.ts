import { afterEach, describe, expect, it } from 'vitest'
import { encodePublicKey } from '../../../src/Modules/Sharing/index'
import { newIdentity } from '../Sharing/sealingSubject'
import {
  identityUnavailable,
  loadLender,
  openWindow,
  replaceOnElectron,
  world
} from './lenderSubject'

const restores: (() => void)[] = []
afterEach(() => {
  for (const restore of restores.splice(0)) restore()
})

describe('what the Mail module is lent: Sharing', () => {
  it('passes each request to Sharing’s lender as it came', async () => {
    const lender = await loadLender()
    const request = { entry: { name: 'n' }, recipientFps: ['ab'], identity: { pub: {} } }
    await lender.addressesFor(['ab', 'cd'])
    await lender.sealAndWrite(request)
    await lender.getIdentity()
    await lender.pubWithLabel('Laptop')
    expect(lender.keyFileBasename('Laptop', 'ab')).toBe('Me-diffbro-key.diffbrokey')
    expect(world.asked).toEqual([
      ['addressesFor', ['ab', 'cd']],
      ['sealAndWrite', request],
      ['getIdentity'],
      ['pubWithLabel', 'Laptop'],
      ['keyFileBasename', 'Laptop', 'ab']
    ])
  })

  it('writes a public key as the key file’s text', async () => {
    const lender = await loadLender()
    const { pub } = newIdentity()
    expect(lender.encodePublicKey(pub)).toEqual(encodePublicKey(pub))
  })

  it('answers a locked identity as a refusal, and lets any other fault through', async () => {
    const lender = await loadLender()
    const fault = await identityUnavailable()
    const locked = lender.guardIdentity(async () => Promise.reject(fault))
    await expect(locked()).resolves.toEqual({ error: 'identity-unavailable' })
    const broken = lender.guardIdentity(async () => Promise.reject(new Error('disk')))
    await expect(broken()).rejects.toThrow('disk')
    await expect(lender.guardIdentity(async () => Promise.resolve('ran'))()).resolves.toBe('ran')
  })
})

describe('what the Mail module is lent: the link policy', () => {
  it('lets out only a mailto: with an addressee, and no attachment', async () => {
    const lender = await loadLender()
    expect(lender.isSafeMailtoUrl('mailto:ana@example.com?subject=x', {})).toBe(true)
    expect(lender.isSafeMailtoUrl('mailto:ana@example.com?attach=/etc/passwd', {})).toBe(false)
    expect(lender.isSafeMailtoUrl('https://example.com', {})).toBe(false)
    expect(lender.isSafeMailtoUrl('mailto:?subject=x', { allowEmptyAddressee: false })).toBe(false)
    expect(lender.isSafeMailtoUrl('mailto:?subject=x', { allowEmptyAddressee: true })).toBe(true)
  })
})

describe('what the Mail module is lent: Electron', () => {
  it('names the window a page belongs to, and undefined, not null, for none', async () => {
    const lender = await loadLender()
    openWindow('other')
    const asking = openWindow('asking')
    expect(lender.windowOf(asking.webContents)).toBe(asking)
    expect(lender.windowOf({ page: 'gone' })).toBeUndefined()
  })

  it('asks, opens and reveals through Electron as it stands when called', async () => {
    const lender = await loadLender()
    const parent = openWindow('asking')
    await lender.showMessageBox(parent, { message: 'Send?' })
    await lender.openExternal('mailto:ana@example.com')
    lender.showItemInFolder('/out/x.diffbro')
    replaceOnElectron('dialog', 'showMessageBox', Promise.resolve({ response: 1 }))
    replaceOnElectron('shell', 'openExternal', Promise.resolve())
    replaceOnElectron('shell', 'showItemInFolder', undefined)
    await expect(lender.showMessageBox(parent, { message: 'Again?' })).resolves.toEqual({
      response: 1
    })
    await lender.openExternal('mailto:ben@example.com')
    lender.showItemInFolder('/out/y.diffbro')
    expect(world.asked).toEqual([
      ['showMessageBox', parent, { message: 'Send?' }],
      ['openExternal', 'mailto:ana@example.com'],
      ['showItemInFolder', '/out/x.diffbro'],
      ['replaced showMessageBox', parent, { message: 'Again?' }],
      ['replaced openExternal', 'mailto:ben@example.com'],
      ['replaced showItemInFolder', '/out/y.diffbro']
    ])
  })
})
