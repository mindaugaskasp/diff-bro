import { afterEach, describe, expect, it, vi } from 'vitest'
import { MAX_PER_REMOTE, admission, burstRunner, computerName, rateLimit } from './subject'

afterEach(() => {
  vi.useRealTimers()
})

describe('a rate limit', () => {
  it('lets a few through per key in a window, and no more', () => {
    const limit = rateLimit(3, 60_000)
    expect([1, 2, 3].map((now) => limit.allow('a', now))).toEqual([true, true, true])
    expect(limit.allow('a', 4)).toBe(false)
    expect(limit.allow('b', 4)).toBe(true)
    expect(limit.allow('a', 60_000)).toBe(false)
    expect(limit.allow('a', 60_001)).toBe(true)
    expect(limit.allow('a', 60_001)).toBe(false)
  })

  it('does not count what it turned away', () => {
    const limit = rateLimit(1, 100)
    expect(limit.allow('a', 0)).toBe(true)
    expect(limit.allow('a', 99)).toBe(false)
    expect(limit.allow('a', 100)).toBe(true)
  })

  it('forgets a key once its window has passed', () => {
    const limit = rateLimit(3, 100)
    limit.allow('a', 0)
    limit.allow('b', 50)
    expect(limit.size()).toBe(2)
    limit.allow('c', 100)
    expect(limit.size()).toBe(2)
    limit.allow('c', 150)
    expect(limit.size()).toBe(1)
  })
})

describe('a burst of calls', () => {
  it('runs once, a while after the first', () => {
    vi.useFakeTimers()
    let runs = 0
    const run = burstRunner(() => {
      runs += 1
    }, 100)
    run()
    run()
    vi.advanceTimersByTime(99)
    run()
    expect(runs).toBe(0)
    vi.advanceTimersByTime(1)
    expect(runs).toBe(1)
    vi.advanceTimersByTime(500)
    expect(runs).toBe(1)
    run()
    vi.advanceTimersByTime(100)
    expect(runs).toBe(2)
  })
})

describe('connections from one address', () => {
  it('are admitted a few at a time, and leave room for everyone else', () => {
    const open = admission()
    for (let index = 0; index < MAX_PER_REMOTE; index += 1) {
      expect(open.admit('192.168.1.66')).toBe(true)
    }
    expect(open.admit('192.168.1.66')).toBe(false)
    expect(open.admit('192.168.1.5')).toBe(true)
    open.release('192.168.1.66')
    expect(open.admit('192.168.1.66')).toBe(true)
    expect(open.admit('192.168.1.66')).toBe(false)
    expect(MAX_PER_REMOTE).toBe(4)
  })

  it('are counted down to none, and a release nobody took changes nothing', () => {
    const open = admission()
    open.release('192.168.1.9')
    open.admit('192.168.1.9')
    open.release('192.168.1.9')
    open.release('192.168.1.9')
    for (let index = 0; index < MAX_PER_REMOTE; index += 1) {
      expect(open.admit('192.168.1.9')).toBe(true)
    }
    expect(open.admit('192.168.1.9')).toBe(false)
  })
})

const computer = (changes: object = {}): Parameters<typeof computerName>[0] => ({
  platform: 'linux',
  env: {},
  hostname: () => 'host.local',
  run: () => Promise.reject(new Error('not run')),
  ...changes
})

describe('the name of this computer', () => {
  it('is the friendly one macOS keeps, asked for without a shell', async () => {
    const ran: unknown[][] = []
    const run = (file: string, args: string[]): Promise<string> => {
      ran.push([file, args])
      return Promise.resolve(' Ana’s MacBook \n')
    }
    expect(await computerName(computer({ platform: 'darwin', run }))).toBe('Ana’s MacBook')
    expect(ran).toEqual([['/usr/sbin/scutil', ['--get', 'ComputerName']]])
  })

  it('is the host name on macOS when the friendly one is empty or cannot be asked for', async () => {
    const empty = computer({ platform: 'darwin', run: () => Promise.resolve('  \n') })
    expect(await computerName(empty)).toBe('host.local')
    expect(await computerName(computer({ platform: 'darwin' }))).toBe('host.local')
  })

  it('is what Windows calls it, and the host name anywhere else', async () => {
    const windows = computer({ platform: 'win32', env: { COMPUTERNAME: 'ANA-PC' } })
    expect(await computerName(windows)).toBe('ANA-PC')
    expect(await computerName(computer({ platform: 'win32' }))).toBe('host.local')
    expect(await computerName(computer({ env: { COMPUTERNAME: 'ANA-PC' } }))).toBe('host.local')
  })
})
