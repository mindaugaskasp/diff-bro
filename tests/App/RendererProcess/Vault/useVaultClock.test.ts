import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, reactive } from 'vue'
import { countdownClock } from '../../../../src/App/RendererProcess/Vault/countdownClock'
import { useVaultClock } from '../../../../src/App/RendererProcess/Vault/useVaultClock'
import { mountedIn } from '../../../Shared/Ui/mountedIn'

const START = 10_000_000
const MINUTE = 60_000
const HOUR = 60 * MINUTE

interface Vault {
  entries: { expiresAt: number | null }[]
  ticks: number
  tick: () => void
}

function vaultOf(expiries: (number | null)[]): Vault {
  const vault: Vault = reactive({
    entries: expiries.map((expiresAt) => ({ expiresAt })),
    ticks: 0,
    tick(): void {
      vault.ticks += 1
      const live = vault.entries.filter(
        (diff) => diff.expiresAt === null || diff.expiresAt > Date.now()
      )
      if (live.length !== vault.entries.length) vault.entries = live
    }
  })
  return vault
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(START)
})
afterEach(() => {
  vi.useRealTimers()
})

describe('the vault clock', () => {
  it('sleeps while every diff is kept', () => {
    const vault = vaultOf([null])
    const { unmount } = mountedIn(() => {
      useVaultClock(vault)
      return {}
    })
    vi.advanceTimersByTime(HOUR)
    expect(vault.ticks).toBe(1)
    unmount()
  })

  it('wakes once a minute while every chip reads above an hour', () => {
    const vault = vaultOf([START + 3 * HOUR])
    const { unmount } = mountedIn(() => {
      useVaultClock(vault)
      return {}
    })
    vi.advanceTimersByTime(10 * MINUTE)
    expect(vault.ticks).toBe(11)
    expect(countdownClock.value).toBe(START + 9 * MINUTE + 1)
    unmount()
  })

  it('wakes each second in a chip’s last hour, and purges it the moment it expires', async () => {
    const vault = vaultOf([START + 5000, null])
    const { unmount } = mountedIn(() => {
      useVaultClock(vault)
      return {}
    })
    vi.advanceTimersByTime(4000)
    expect(vault.ticks).toBe(5)
    vi.advanceTimersByTime(1001)
    await nextTick()
    expect(vault.entries).toEqual([{ expiresAt: null }])
    vi.advanceTimersByTime(HOUR)
    expect(vault.ticks).toBe(8)
    unmount()
  })

  it('reschedules for a diff saved later, and stops when unmounted', async () => {
    const vault = vaultOf([])
    const { unmount } = mountedIn(() => {
      useVaultClock(vault)
      return {}
    })
    vault.entries.push({ expiresAt: START + 2 * HOUR + 30_000 })
    await nextTick()
    vi.advanceTimersByTime(30_001)
    expect(vault.ticks).toBe(3)
    unmount()
    vi.advanceTimersByTime(HOUR)
    expect(vault.ticks).toBe(3)
  })
})
