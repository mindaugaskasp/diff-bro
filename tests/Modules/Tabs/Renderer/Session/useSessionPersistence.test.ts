import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, reactive } from 'vue'
import { useSessionPersistence } from '../../../../../src/Modules/Tabs/Renderer/Session/useSessionPersistence'
import type { SessionSource } from '../../../../../src/Modules/Tabs/Renderer/Session/SessionSource'

interface FakeTabs extends SessionSource {
  saves: number
}

const snapshotOf = (pasted: string): FakeTabs['liveDocument'] => ({
  snapshot: { pasteLeft: pasted },
  diffSaved: false
})

function fakeTabs(): FakeTabs {
  const tabs: FakeTabs = reactive({
    activeId: 'a',
    tabs: [{ id: 'a', title: 'a', diffSaved: false, snapshot: {} }],
    liveDocument: snapshotOf(''),
    saves: 0,
    saveSession: async (): Promise<void> => {
      tabs.saves += 1
      return Promise.resolve()
    }
  })
  return tabs
}

function hide(isHidden: boolean): void {
  Object.defineProperty(document, 'visibilityState', {
    value: isHidden ? 'hidden' : 'visible',
    configurable: true
  })
  document.dispatchEvent(new Event('visibilitychange'))
}

async function type(tabs: FakeTabs, pasted: string): Promise<void> {
  Object.assign(tabs, { liveDocument: snapshotOf(pasted) })
  await nextTick()
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
  Reflect.deleteProperty(document, 'visibilityState')
})

describe('a large session', () => {
  it('waits longer for the typing to pause than a small one does', async () => {
    const tabs = fakeTabs()
    const session = useSessionPersistence(tabs, { delay: 500 })
    await type(tabs, 'x'.repeat(1_200_000))
    await vi.advanceTimersByTimeAsync(1499)
    expect(tabs.saves).toBe(0)
    await vi.advanceTimersByTimeAsync(1)
    expect(tabs.saves).toBe(1)
    await type(tabs, 'small')
    await vi.advanceTimersByTimeAsync(500)
    expect(tabs.saves).toBe(2)
    session.stop()
  })
})

describe('a session write still waiting', () => {
  it('is made at once when the window is hidden, and not when it is shown', async () => {
    const tabs = fakeTabs()
    const session = useSessionPersistence(tabs, { delay: 500 })
    await type(tabs, 'unsaved')
    hide(false)
    expect(tabs.saves).toBe(0)
    hide(true)
    expect(tabs.saves).toBe(1)
    hide(true)
    expect(tabs.saves).toBe(1)
    session.stop()
  })

  it('is not made for a hidden window once the watching has stopped', async () => {
    const tabs = fakeTabs()
    const session = useSessionPersistence(tabs, { delay: 500 })
    await type(tabs, 'unsaved')
    session.stop()
    hide(true)
    expect(tabs.saves).toBe(0)
  })
})
