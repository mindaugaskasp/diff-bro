// A highlight on a row you cannot see is not feedback. This is the half of the
// new-row marker that is behaviour rather than CSS: locate the row, expand the
// section holding it, scroll it into view, and retire the mark on a timer.
// jsdom has no layout, so scrollIntoView is spied rather than measured.
import { type Mock, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type EffectScope, type Ref, effectScope, nextTick, ref } from 'vue'
import { NEW_ROW_TTL_MS, type NewRowMarkerOptions, type RowPlace, useNewRowMarker } from './subject'

interface Revealed {
  id: string
  opts: unknown
}

interface Marker {
  markedId: Ref<string | null>
  retire: Mock<() => void>
  onHidden: Mock<(id: string) => void>
  open: Mock<() => void>
}

const seen: { revealed: Revealed | null; scope: EffectScope | null } = {
  revealed: null,
  scope: null
}

// One row in the document, addressable the way the composable addresses it.
function putRow(id: string): void {
  document.body.innerHTML = `<li data-new-row="${id}"></li>`
  const row = document.querySelector(`[data-new-row="${id}"]`)
  if (!row) throw new Error('the row did not render')
  row.scrollIntoView = vi.fn((opts?: unknown) => {
    seen.revealed = { id, opts }
  })
}

// Run inside a scope, the way a component owns one, so onScopeDispose is reachable.
function install(options: NewRowMarkerOptions): void {
  seen.scope = effectScope()
  seen.scope.run(() => {
    useNewRowMarker(options)
  })
}

const placeOf = (id: string): RowPlace => {
  if (id === 'visible') return 'visible'
  return id === 'filtered' ? 'filtered' : 'elsewhere'
}

const setup = (over: Partial<NewRowMarkerOptions> = {}): Marker => {
  const markedId = ref<string | null>(null)
  const retire = vi.fn((): void => {
    markedId.value = null
  })
  const onHidden = vi.fn<(id: string) => void>()
  const open = vi.fn<() => void>()
  install({ markedId: () => markedId.value, locate: placeOf, retire, onHidden, open, ...over })
  return { markedId, retire, onHidden, open }
}

const settle = async (): Promise<void> => {
  await nextTick()
  await nextTick()
}

beforeEach(() => {
  vi.useFakeTimers()
  seen.revealed = null
  document.body.innerHTML = ''
})
afterEach(() => {
  seen.scope?.stop()
  seen.scope = null
  vi.useRealTimers()
})

describe('revealing the row', () => {
  it('scrolls a located row into view with block: nearest', async () => {
    const { markedId } = setup()
    putRow('visible')
    markedId.value = 'visible'
    await settle()
    // `nearest`, so a row already on screen does not jerk the list.
    expect(seen.revealed).toEqual({ id: 'visible', opts: { block: 'nearest' } })
  })

  it('expands the section BEFORE looking for the row', async () => {
    const order: string[] = []
    const { markedId } = setup({
      open: (): void => {
        order.push('open')
        putRow('visible')
      }
    })
    markedId.value = 'visible'
    await settle()
    order.push('reveal')
    // A marker inside a collapsed section is invisible by construction.
    expect(order).toEqual(['open', 'reveal'])
    expect(seen.revealed?.id).toBe('visible')
  })

  it('survives a marked id whose row never rendered', async () => {
    const { markedId, retire } = setup()
    markedId.value = 'visible'
    await settle()
    expect(seen.revealed).toBeNull()
    // Still retires: a mark nothing drew must not leave the state key stuck.
    vi.advanceTimersByTime(NEW_ROW_TTL_MS)
    expect(retire).toHaveBeenCalledOnce()
  })
})

describe('a row the filter excludes', () => {
  it('says so instead of animating something off-list', async () => {
    const { markedId, onHidden, open } = setup()
    markedId.value = 'filtered'
    await settle()
    expect(onHidden).toHaveBeenCalledWith('filtered')
    // The user's filter is theirs; it is reported, never cleared for them.
    expect(open).not.toHaveBeenCalled()
    expect(seen.revealed).toBeNull()
  })

  it('still retires on the timer', async () => {
    const { markedId, retire } = setup()
    markedId.value = 'filtered'
    await nextTick()
    vi.advanceTimersByTime(NEW_ROW_TTL_MS)
    expect(retire).toHaveBeenCalledOnce()
  })
})

describe('a row belonging to another section', () => {
  it('is left entirely alone — no reveal, no notice, no timer', async () => {
    const { markedId, onHidden, open, retire } = setup()
    markedId.value = 'other-section'
    await settle()
    expect(onHidden).not.toHaveBeenCalled()
    expect(open).not.toHaveBeenCalled()
    vi.advanceTimersByTime(NEW_ROW_TTL_MS)
    // The section that owns it arms the timer; two panels must not double-retire.
    expect(retire).not.toHaveBeenCalled()
  })
})

describe('retiring', () => {
  it('retires after the TTL and not before', async () => {
    const { markedId, retire } = setup()
    putRow('visible')
    markedId.value = 'visible'
    await nextTick()
    vi.advanceTimersByTime(NEW_ROW_TTL_MS - 1)
    expect(retire).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(retire).toHaveBeenCalledOnce()
  })

  it('restarts the clock when a second create replaces the id', async () => {
    const markedId = ref<string | null>(null)
    const retire = vi.fn()
    install({
      markedId: () => markedId.value,
      locate: () => 'visible',
      retire,
      onHidden: vi.fn(),
      open: vi.fn()
    })
    putRow('first')
    markedId.value = 'first'
    await nextTick()
    vi.advanceTimersByTime(NEW_ROW_TTL_MS - 100)

    putRow('second')
    markedId.value = 'second'
    await nextTick()
    vi.advanceTimersByTime(200)
    // The first row's timer must not retire the second row's mark early.
    expect(retire).not.toHaveBeenCalled()
    vi.advanceTimersByTime(NEW_ROW_TTL_MS)
    expect(retire).toHaveBeenCalledOnce()
  })

  it('drops its timer when the marker is cleared by an interaction', async () => {
    const { markedId, retire } = setup()
    putRow('visible')
    markedId.value = 'visible'
    await nextTick()
    markedId.value = null
    await nextTick()
    vi.advanceTimersByTime(NEW_ROW_TTL_MS * 2)
    expect(retire).not.toHaveBeenCalled()
  })

  it('drops its timer when the panel goes away', async () => {
    const { markedId, retire } = setup()
    putRow('visible')
    markedId.value = 'visible'
    await nextTick()
    seen.scope?.stop()
    vi.advanceTimersByTime(NEW_ROW_TTL_MS * 2)
    expect(retire).not.toHaveBeenCalled()
  })

  it('keeps its mark for a minute', () => {
    expect(NEW_ROW_TTL_MS).toBe(60_000)
  })
})
