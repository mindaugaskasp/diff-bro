import { describe, expect, it } from 'vitest'
import { mailRoutes } from '../../../../src/Modules/Mail/index'
import { fakePorts } from '../fakePorts'

function routesOver(): {
  handOffDiff: (request: unknown) => Promise<unknown>
  handOffKey: (request: unknown) => Promise<unknown>
  openedUrls: string[]
} {
  const { ports, seen } = fakePorts()
  const [diff, key] = mailRoutes(ports)
  if (!diff || !key) throw new Error('the module has two routes')
  return {
    handOffDiff: (request) => diff.answer(request, {}),
    handOffKey: (request) => key.answer(request, {}),
    openedUrls: seen.openedUrls
  }
}

const DIFF = { entry: { name: 'a ↔ b' }, recipientFps: ['fp-ana'] }

describe('the mail channels', () => {
  it.each([
    [{ ...DIFF, recipientFps: 'fp-ana' }],
    [{ ...DIFF, recipientFps: [42] }],
    [{ ...DIFF, recipientFps: ['f'.repeat(257)] }],
    [{ ...DIFF, entry: 'a diff' }],
    [{ ...DIFF, entry: null }],
    [{ recipientFps: ['fp-ana'] }],
    [{ ...DIFF, note: 42 }],
    [{ ...DIFF, subjectTemplate: ['x'] }],
    [{ ...DIFF, shouldReveal: 'yes' }],
    [null]
  ])('refuse a diff hand-off of the wrong shape before anything runs: %j', async (request) => {
    const routes = routesOver()
    await expect(routes.handOffDiff(request)).rejects.toThrow()
    expect(routes.openedUrls).toEqual([])
  })

  it.each([[{ label: 42 }], [{ label: 'x'.repeat(1001) }], [{ shouldReveal: 1 }], [null]])(
    'refuse a key hand-off of the wrong shape: %j',
    async (request) => {
      const routes = routesOver()
      await expect(routes.handOffKey(request)).rejects.toThrow()
      expect(routes.openedUrls).toEqual([])
    }
  )

  it('answer a well-shaped request with what the hand-off came to', async () => {
    const routes = routesOver()
    await expect(routes.handOffDiff(DIFF)).resolves.toMatchObject({
      ok: true,
      value: { kind: 'opened', name: 'sealed.diffbro', isCopied: true, to: 'Ana' }
    })
    await expect(routes.handOffKey({})).resolves.toMatchObject({
      ok: true,
      value: { kind: 'opened', name: 'key.diffbrokey', to: '' }
    })
  })
})
