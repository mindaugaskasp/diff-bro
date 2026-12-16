import { describe, expect, it, vi } from 'vitest'

const dialled: unknown[] = vi.hoisted(() => [])

vi.mock('../../../../../src/Modules/LAN/Infrastructure/Connection/connectTo', () => ({
  connectTo: async (endpoint: unknown): Promise<string> => {
    dialled.push(endpoint)
    return Promise.resolve('connection')
  }
}))

const { connectToPeer } =
  await import('../../../../../src/Modules/LAN/Infrastructure/Connection/connectToPeer')

const idle = (): void => undefined

describe('connectToPeer', () => {
  it('dials a private address on another machine', async () => {
    await expect(
      connectToPeer({ address: '192.168.1.9', port: 5000 }, { onFrame: idle })
    ).resolves.toBe('connection')
    expect(dialled).toEqual([{ address: '192.168.1.9', port: 5000 }])
  })

  it.each(['127.0.0.1', '127.8.0.1', '::1', '::ffff:127.0.0.1', '8.8.8.8'])(
    'refuses %s without dialling it',
    async (address) => {
      dialled.length = 0
      await expect(connectToPeer({ address, port: 5000 }, { onFrame: idle })).rejects.toThrow(
        'not-private'
      )
      expect(dialled).toEqual([])
    }
  )
})
