import type * as Net from 'node:net'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { listenOnPrivate } from '../../../../../src/Modules/LAN/Infrastructure/Connection/listenOnPrivate'

type Accept = (socket: unknown) => void

const seen: { options: unknown[]; accepts: Accept[] } = vi.hoisted(() => ({
  options: [],
  accepts: []
}))

vi.mock('node:net', async (importOriginal) => {
  const real = await importOriginal<typeof Net>()
  const recordingServer = (options: Net.ServerOpts, accept: Accept): Net.Server => {
    seen.options.push(options)
    seen.accepts.push(accept)
    return real.createServer(options, accept)
  }
  return {
    ...real,
    createServer: recordingServer,
    default: { ...real, createServer: recordingServer }
  }
})

afterEach(() => {
  seen.options.length = 0
  seen.accepts.length = 0
})

describe('listenOnPrivate', () => {
  it('takes each connection paused, so a refused peer’s bytes are never read', async () => {
    const frames: unknown[] = []
    const listener = await listenOnPrivate(['127.0.0.1'], {
      onFrame: (frame) => frames.push(frame)
    })
    expect(seen.options).toEqual([{ pauseOnConnect: true }])
    const told: string[] = []
    const stranger = {
      remoteAddress: '8.8.8.8',
      destroy: (): void => {
        told.push('destroyed')
      },
      resume: (): void => {
        told.push('resumed')
      }
    }
    for (const accept of seen.accepts) accept(stranger)
    expect(told).toEqual(['destroyed'])
    expect(frames).toEqual([])
    await listener.close()
  })
})
