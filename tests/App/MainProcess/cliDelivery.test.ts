import { describe, expect, it, vi } from 'vitest'

vi.mock('../../../src/App/MainProcess/ensureMainWindow', () => ({
  ensureMainWindow: (): null => null
}))
vi.mock('../../../src/App/MainProcess/appendLog', () => ({ appendLog: (): void => undefined }))

const { CLI_DELIVERY } = await import('../../../src/App/MainProcess/cliDelivery')

describe('CLI_DELIVERY.rendererReady', () => {
  it('takes no listener but a page, and keeps the command waiting for one', () => {
    CLI_DELIVERY.deliver({ name: 'raise' })
    for (const sender of [undefined, null, {}, { send: 'no' }]) CLI_DELIVERY.rendererReady(sender)
    const sent: unknown[] = []
    CLI_DELIVERY.rendererReady({
      send: (...given: unknown[]): void => void sent.push(given),
      isDestroyed: (): boolean => false
    })
    expect(sent).toEqual([['cli:command', { name: 'raise' }]])
  })
})
