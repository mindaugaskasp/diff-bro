import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed } from 'vue'
import { openVaultWorld } from './vaultWorld'

const PAYLOAD = { left: 'a', right: 'b' }

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(1_000_000)
})
afterEach(() => {
  vi.useRealTimers()
})

describe('a tick that lets nothing expire', () => {
  it('leaves the lists unread', async () => {
    const { store } = openVaultWorld()
    await store.save('kept', 8, PAYLOAD)
    let reads = 0
    const shown = computed(() => {
      reads += 1
      return store.ownActive().length
    })
    expect(shown.value).toBe(1)
    for (let second = 1; second <= 60; second += 1) {
      vi.setSystemTime(1_000_000 + second * 1000)
      store.tick()
      expect(shown.value).toBe(1)
    }
    expect(reads).toBe(1)
  })
})
