import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { firstByteDeadline } from '../../../../../src/Modules/LAN/Infrastructure/Connection/firstByteDeadline'
import { SOCKET_LIMITS } from '../../../../../src/Modules/LAN/Infrastructure/Connection/socketLimits'

function quietSocket(): {
  socket: Parameters<typeof firstByteDeadline>[0]
  say: (event: string) => void
  destroys: () => number
} {
  const listeners = new Map<string, () => void>()
  const seen = { destroys: 0 }
  return {
    socket: {
      once: (event: string, listener: () => void) => listeners.set(event, listener),
      destroy: () => (seen.destroys += 1)
    },
    say: (event) => listeners.get(event)?.(),
    destroys: () => seen.destroys
  }
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('firstByteDeadline', () => {
  it('gives an accepted connection five seconds to say something', () => {
    expect(SOCKET_LIMITS.firstByteMs).toBe(5000)
  })

  it('drops a socket that has said nothing by then', () => {
    const quiet = quietSocket()
    firstByteDeadline(quiet.socket, 5000)
    vi.advanceTimersByTime(4999)
    expect(quiet.destroys()).toBe(0)
    vi.advanceTimersByTime(1)
    expect(quiet.destroys()).toBe(1)
  })

  it.each(['data', 'close'])('stands down once the socket says %s', (event) => {
    const quiet = quietSocket()
    firstByteDeadline(quiet.socket, 5000)
    quiet.say(event)
    vi.advanceTimersByTime(60_000)
    expect(quiet.destroys()).toBe(0)
  })
})
