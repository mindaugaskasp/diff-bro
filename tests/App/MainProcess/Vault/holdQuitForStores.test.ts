import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

interface QuitWorld {
  quits: number
  isUnwritten: boolean
  land: () => void
}

const world = vi.hoisted((): QuitWorld => ({ quits: 0, isUnwritten: false, land: () => undefined }))

vi.mock('electron', () => ({
  app: {
    quit: (): void => {
      world.quits += 1
    }
  }
}))

vi.mock('../../../../src/App/MainProcess/Vault/vault', () => ({
  VAULT: {
    hasUnwrittenStores: (): boolean => world.isUnwritten,
    settleStores: async (): Promise<void> =>
      new Promise<void>((resolve) => {
        world.land = (): void => {
          world.isUnwritten = false
          resolve()
        }
      })
  }
}))

type Hold = (event: { preventDefault: () => void }) => void

async function freshHold(): Promise<Hold> {
  vi.resetModules()
  return (await import('../../../../src/App/MainProcess/Vault/holdQuitForStores')).holdQuitForStores
}

const quitEvent = (): { preventDefault: () => void; isPrevented: boolean } => {
  const event = {
    isPrevented: false,
    preventDefault: (): void => {
      event.isPrevented = true
    }
  }
  return event
}

beforeEach(() => {
  vi.useFakeTimers()
  world.quits = 0
})
afterEach(() => {
  vi.useRealTimers()
})

describe('a quit while a store is still being written', () => {
  it('goes ahead at once when every save has landed', async () => {
    const hold = await freshHold()
    world.isUnwritten = false
    const event = quitEvent()
    hold(event)
    expect([event.isPrevented, world.quits]).toEqual([false, 0])
  })

  it('is held until the save lands, then asked for again and let through', async () => {
    const hold = await freshHold()
    world.isUnwritten = true
    const held = quitEvent()
    hold(held)
    expect([held.isPrevented, world.quits]).toEqual([true, 0])
    world.land()
    await vi.advanceTimersByTimeAsync(0)
    expect(world.quits).toBe(1)
    const again = quitEvent()
    hold(again)
    expect(again.isPrevented).toBe(false)
  })

  it('is held no longer than five seconds, and never twice', async () => {
    const hold = await freshHold()
    world.isUnwritten = true
    hold(quitEvent())
    await vi.advanceTimersByTimeAsync(4999)
    expect(world.quits).toBe(0)
    await vi.advanceTimersByTimeAsync(1)
    expect(world.quits).toBe(1)
    const again = quitEvent()
    hold(again)
    expect(again.isPrevented).toBe(false)
  })
})
