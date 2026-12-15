import { describe, expect, it } from 'vitest'
import { MailHandoffService } from '../../../../src/Modules/Mail/Application/MailHandoffService'
import { err } from '../../../../src/Shared/Kernel/err'
import { fakePorts } from '../fakePorts'

const DIFF = { entry: { name: 'a ↔ b' }, recipientFps: ['fp-ana'] }
const CALLER = { sender: 'window-1' }

describe('MailHandoffService', () => {
  it('never opens a URL the policy refuses, and asks nothing of the user for it', async () => {
    const { ports, seen } = fakePorts({ isSafeMailtoUrl: () => false })
    const service = new MailHandoffService(ports)
    await expect(service.handOffDiff(DIFF, CALLER)).resolves.toEqual(
      err({ code: 'bad-address', path: '/out/sealed.diffbro' })
    )
    await expect(service.handOffKey({}, CALLER)).resolves.toEqual(
      err({ code: 'bad-address', path: '/stage/key.diffbrokey' })
    )
    expect(seen.confirmedBy).toEqual([])
    expect(seen.openedUrls).toEqual([])
  })

  it('asks the policy about the very URL it opens, addressed for a diff and not for a key', async () => {
    const { ports, seen } = fakePorts()
    const service = new MailHandoffService(ports)
    await service.handOffDiff(DIFF, CALLER)
    await service.handOffKey({ label: 'Ana' }, CALLER)
    expect(seen.policyAsked.map(([, isUnaddressedAllowed]) => isUnaddressedAllowed)).toEqual([
      false,
      true
    ])
    expect(seen.policyAsked.map(([url]) => url)).toEqual(seen.openedUrls)
  })

  it('confirms with whoever sent the request', async () => {
    const { ports, seen } = fakePorts()
    const service = new MailHandoffService(ports)
    await service.handOffDiff(DIFF, CALLER)
    await service.handOffKey({}, CALLER)
    expect(seen.confirmedBy).toEqual([CALLER, CALLER])
  })

  it('reads the name and the expiry off the entry only when they are text and a time', async () => {
    const { ports, seen } = fakePorts()
    const service = new MailHandoffService(ports)
    const template = { subjectTemplate: '{name}|{expires}|' }
    await service.handOffDiff(
      { ...DIFF, ...template, entry: { name: 42, expiresAt: 'soon' } },
      CALLER
    )
    await service.handOffDiff({ ...DIFF, ...template, entry: { name: 'n', expiresAt: 0 } }, CALLER)
    expect(seen.openedUrls.map((url) => new URL(url).searchParams.get('subject'))).toEqual([
      '||',
      'n||'
    ])
  })
})
