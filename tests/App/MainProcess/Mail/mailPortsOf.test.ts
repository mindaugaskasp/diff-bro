import { describe, expect, it } from 'vitest'
import { mailPortsOf } from '../../../../src/App/MainProcess/Mail/mailPortsOf'
import { err } from '../../../../src/Shared/Kernel/err'
import { ok } from '../../../../src/Shared/Kernel/ok'
import { idleLegacyMain } from '../Legacy/idleLegacyMain'

type LegacyMail = ReturnType<typeof idleLegacyMain>['mail']

function portsOver(mail: Partial<LegacyMail>): ReturnType<typeof mailPortsOf> {
  const idle = idleLegacyMain()
  return mailPortsOf({ ...idle, mail: { ...idle.mail, ...mail } })
}

const QUESTION = { message: 'M', detail: 'D', confirmLabel: 'Open', cancelLabel: 'Cancel' }

describe('mailPortsOf', () => {
  it('reads a trust store refusal, with who it holds no address for', async () => {
    const refused = portsOver({
      addressesFor: () => Promise.resolve({ error: 'no-address', who: ['Ana', 42] })
    })
    await expect(refused.addressesFor(['fp'])).resolves.toEqual(
      err({ code: 'no-address', who: ['Ana', ''] })
    )
    const shapeless = portsOver({ addressesFor: () => Promise.resolve(null) })
    await expect(shapeless.addressesFor(['fp'])).resolves.toEqual(
      err({ code: 'failed', who: undefined })
    )
  })

  it('reads the addresses of an answer that has them', async () => {
    const found = portsOver({
      addressesFor: (): Promise<unknown> =>
        Promise.resolve({ ok: true, to: [{ label: 'Ana', email: 'ana@example.com', more: 1 }] })
    })
    await expect(found.addressesFor(['fp'])).resolves.toEqual(
      ok([{ label: 'Ana', email: 'ana@example.com' }])
    )
  })

  it('seals with the identity key, for the recipients asked for', async () => {
    const sealRequests: unknown[] = []
    const ports = portsOver({
      ['getIdentity']: () => Promise.resolve('IDENTITY'),
      sealAndWrite: (request) => {
        sealRequests.push(request)
        return Promise.resolve({ ok: true, path: '/out/a.diffbro' })
      }
    })
    await expect(ports.sealAndWrite({ name: 'n' }, ['fp'])).resolves.toEqual({
      kind: 'sealed',
      path: '/out/a.diffbro'
    })
    expect(sealRequests).toEqual([
      { entry: { name: 'n' }, recipientFps: ['fp'], identity: 'IDENTITY' }
    ])
  })

  it('reads a cancelled save, a refusal and what the identity guard answers', async () => {
    const answering = (answer: unknown): ReturnType<typeof portsOver> =>
      portsOver({ sealAndWrite: () => Promise.resolve(answer) })
    await expect(answering({ canceled: true }).sealAndWrite({}, [])).resolves.toEqual({
      kind: 'cancelled'
    })
    await expect(answering({ error: 'expired' }).sealAndWrite({}, [])).resolves.toEqual({
      kind: 'refused',
      code: 'expired'
    })
    await expect(answering({ ok: true }).sealAndWrite({}, [])).resolves.toEqual({
      kind: 'refused',
      code: 'failed'
    })
    const guarded = portsOver({
      guardIdentity: () => (): Promise<unknown> =>
        Promise.resolve({ error: 'identity-unavailable' })
    })
    await expect(guarded.sealAndWrite({}, [])).resolves.toEqual({
      kind: 'refused',
      code: 'identity-unavailable'
    })
    await expect(guarded.publicKeyFile(null)).resolves.toEqual(err('identity-unavailable'))
  })

  it('builds the key file from the public key, under the name Sharing gives it', async () => {
    const ports = portsOver({
      pubWithLabel: (label) => Promise.resolve({ label, fingerprint: 'fp12' }),
      keyFileBasename: (label, fingerprint) => `${label}-${fingerprint}.diffbrokey`,
      encodePublicKey: () => 'KEY'
    })
    const key = await ports.publicKeyFile('Work')
    expect(key).toEqual(
      ok({
        name: 'Work-fp12.diffbrokey',
        bytes: Buffer.from('KEY'),
        label: 'Work',
        fingerprint: 'fp12'
      })
    )
  })

  it('asks the policy with the flag under its own name', () => {
    const asked: unknown[] = []
    const ports = portsOver({
      isSafeMailtoUrl: (...given) => {
        asked.push(given)
        return true
      }
    })
    expect(ports.isSafeMailtoUrl('mailto:', true)).toBe(true)
    expect(asked).toEqual([['mailto:', { allowEmptyAddressee: true }]])
  })

  it('confirms in a box on the window of the sender, and takes only the first button as yes', async () => {
    const boxes: unknown[] = []
    const answering = (response: number): ReturnType<typeof portsOver> =>
      portsOver({
        windowOf: (sender) => ({ windowOf: sender }),
        showMessageBox: (parent, options) => {
          boxes.push({ parent, options })
          return Promise.resolve({ response })
        }
      })
    await expect(answering(0).isConfirmed({ sender: 'S' }, QUESTION)).resolves.toBe(true)
    await expect(answering(1).isConfirmed({ sender: 'S' }, QUESTION)).resolves.toBe(false)
    expect(boxes[0]).toEqual({
      parent: { windowOf: 'S' },
      options: {
        type: 'question',
        buttons: ['Open', 'Cancel'],
        defaultId: 0,
        cancelId: 1,
        message: 'M',
        detail: 'D'
      }
    })
  })

  it('opens and reveals through what it was lent', async () => {
    const calls: string[] = []
    const ports = portsOver({
      openExternal: (url) => {
        calls.push(`open ${url}`)
        return Promise.resolve()
      },
      showItemInFolder: (path): void => {
        calls.push(`reveal ${path}`)
      }
    })
    await ports.openExternal('mailto:a@b.co')
    ports.revealFile('/out/a.diffbro')
    expect(calls).toEqual(['open mailto:a@b.co', 'reveal /out/a.diffbro'])
  })
})
