import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { type Ref, type VNode, createApp, h, nextTick, ref } from 'vue'
import {
  clearToolDrafts,
  clearToolOutput,
  keepToolPins,
  keptToolPins,
  offerToolOutput,
  openToolsStore,
  toolOutput,
  usePanelScroll,
  useToolDraft
} from './rendererSubject'
import { TOOLS } from './subject'

const noop = (): void => {
  // a setter that keeps nothing
}

interface Press {
  readonly isPrevented: () => boolean
  readonly event: Record<string, unknown>
}

function press(key: string, target: unknown = { tagName: 'DIV' }, held = ''): Press {
  let isPrevented = false
  const event = {
    key,
    target,
    metaKey: held === 'meta',
    ctrlKey: held === 'ctrl',
    altKey: held === 'alt',
    preventDefault: (): void => {
      isPrevented = true
    }
  }
  return { event, isPrevented: () => isPrevented }
}

const panel = (): Ref<{ scrollTop: number; clientHeight: number }> =>
  ref({ scrollTop: 100, clientHeight: 200 })

const textarea = (caret: number | null): Record<string, unknown> => ({
  tagName: 'TEXTAREA',
  selectionStart: caret,
  value: 'abcdef'
})

function scrolledBy(key: string, target?: unknown, held?: string): number {
  const scrolled = panel()
  usePanelScroll(scrolled).onKeydown(press(key, target, held).event)
  return scrolled.value.scrollTop - 100
}

describe('scrolling a tool panel from the keyboard', () => {
  it('does nothing before the panel is mounted', () => {
    const pressed = press('ArrowDown')
    usePanelScroll({ value: null }).onKeydown(pressed.event)
    expect(pressed.isPrevented()).toBe(false)
  })

  it.each(['meta', 'ctrl', 'alt'])('leaves a press with %s held', (held) => {
    expect(scrolledBy('ArrowDown', undefined, held)).toBe(0)
  })

  it('leaves keys that are not its own', () => {
    expect(scrolledBy('ArrowLeft')).toBe(0)
    expect(scrolledBy('a')).toBe(0)
    expect(scrolledBy('toString')).toBe(0)
  })

  it('steps by a line and pages by most of a screen', () => {
    expect(scrolledBy('ArrowDown')).toBe(48)
    expect(scrolledBy('ArrowUp')).toBe(-48)
    expect(scrolledBy('PageDown')).toBe(180)
    expect(scrolledBy('PageUp')).toBe(-180)
  })

  it('leaves the keys to a textarea while its caret can still move', () => {
    expect(scrolledBy('ArrowDown', textarea(0))).toBe(0)
    expect(scrolledBy('ArrowDown', textarea(5))).toBe(0)
    expect(scrolledBy('ArrowUp', textarea(1))).toBe(0)
    expect(scrolledBy('PageDown', textarea(3))).toBe(0)
  })

  it('takes over once the caret has nowhere left to go', () => {
    expect(scrolledBy('ArrowDown', textarea(6))).toBe(48)
    expect(scrolledBy('ArrowUp', textarea(0))).toBe(-48)
    expect(scrolledBy('ArrowDown', textarea(null))).toBe(48)
    expect(scrolledBy('ArrowDown', { tagName: 'INPUT', selectionStart: 0, value: 'abc' })).toBe(48)
    expect(scrolledBy('ArrowDown', null)).toBe(48)
  })

  it('claims the key only when the panel moved', () => {
    const scrolled = panel()
    const moved = press('ArrowDown')
    usePanelScroll(scrolled).onKeydown(moved.event)
    expect(moved.isPrevented()).toBe(true)
    const stuck = { value: { clientHeight: 200 } }
    Object.defineProperty(stuck.value, 'scrollTop', { get: () => 0, set: noop })
    const unmoved = press('ArrowUp')
    usePanelScroll(stuck).onKeydown(unmoved.event)
    expect(unmoved.isPrevented()).toBe(false)
  })
})

describe('what a tool keeps while its dialog is closed', () => {
  afterEach(() => {
    clearToolDrafts()
  })

  it('gives a reopened tool back what was typed, each field under its own key', async () => {
    expect(useToolDraft('json.input').value).toBe('')
    useToolDraft('json.input').value = '{"a":1}'
    await nextTick()
    expect(useToolDraft('json.input').value).toBe('{"a":1}')
    expect(useToolDraft('base64.input').value).toBe('')
  })

  it('forgets every draft when cleared', async () => {
    useToolDraft('json.input').value = 'typed'
    await nextTick()
    clearToolDrafts()
    expect(useToolDraft('json.input').value).toBe('')
  })
})

function mountOffering(read: () => string, language: () => string): () => void {
  const app = createApp({
    setup() {
      offerToolOutput(read, language)
      return (): VNode => h('div')
    }
  })
  app.mount(document.createElement('div'))
  return () => {
    app.unmount()
  }
}

describe('what an open tool offers to keep', () => {
  afterEach(() => {
    clearToolOutput()
  })

  it('offers nothing with no panel open', () => {
    expect(toolOutput()).toBeNull()
  })

  it('offers what the panel holds now, read when asked', () => {
    const held = ref('first')
    const unmount = mountOffering(
      () => held.value,
      () => 'json'
    )
    expect(toolOutput()).toEqual({ text: 'first', language: 'json' })
    held.value = ' second '
    expect(toolOutput()).toEqual({ text: ' second ', language: 'json' })
    unmount()
  })

  it('offers nothing while the panel is empty', () => {
    const unmount = mountOffering(
      () => '   ',
      () => 'plaintext'
    )
    expect(toolOutput()).toBeNull()
    unmount()
  })

  it('takes the offer back when the panel unmounts, or when cleared', () => {
    const unmount = mountOffering(
      () => 'kept',
      () => 'plaintext'
    )
    expect(toolOutput()).not.toBeNull()
    unmount()
    expect(toolOutput()).toBeNull()
    const again = mountOffering(
      () => 'kept',
      () => 'plaintext'
    )
    clearToolOutput()
    expect(toolOutput()).toBeNull()
    again()
  })
})

const REGISTRY = TOOLS.map((tool) => tool.id)

describe('the tools store', () => {
  beforeEach(() => {
    keepToolPins(null)
  })

  it.each(['not json', '{"pinned":"json"}', '{}', 'null', '[]'])(
    'starts with nothing pinned over %j',
    (kept) => {
      keepToolPins(kept)
      expect(openToolsStore().pinned).toEqual([])
    }
  )

  it('drops a kept id that is no longer a tool, and repeats', () => {
    keepToolPins(JSON.stringify({ pinned: ['json', 'gone', 'json', 'uuid', 'toString'] }))
    expect(openToolsStore().pinned).toEqual(['json', 'uuid'])
  })

  it('refuses to pin what is not a tool, and keeps nothing for it', () => {
    const store = openToolsStore()
    store.togglePin('nope')
    expect(store.pinned).toEqual([])
    expect(keptToolPins()).toBeNull()
  })

  it('starts with nothing pinned', () => {
    const store = openToolsStore()
    expect(store.pinned).toEqual([])
    expect(store.pinnedCount).toBe(0)
    expect(store.total).toBe(REGISTRY.length)
    expect(store.rows.map((row) => row.id)).toEqual(REGISTRY)
  })

  it('pins and unpins a tool, keeping each change', () => {
    const store = openToolsStore()
    store.togglePin('json')
    store.togglePin('regex')
    expect(store.pinned).toEqual(['json', 'regex'])
    expect(store.isPinned('json')).toBe(true)
    expect(store.isPinned('uuid')).toBe(false)
    expect(store.pinnedCount).toBe(2)
    expect(keptToolPins()).toEqual({ pinned: ['json', 'regex'] })
    store.togglePin('json')
    expect(store.pinned).toEqual(['regex'])
    expect(store.isPinned('json')).toBe(false)
    expect(keptToolPins()).toEqual({ pinned: ['regex'] })
  })

  it('opens again with what was pinned', () => {
    openToolsStore().togglePin('regex')
    expect(openToolsStore().pinned).toEqual(['regex'])
  })

  it('lists rows pinned first, both in registry order, whatever order they were pinned in', () => {
    const store = openToolsStore()
    store.togglePin('regex')
    store.togglePin('json')
    const unpinned = REGISTRY.filter((id) => id !== 'json' && id !== 'regex')
    expect(store.rows.map((row) => row.id)).toEqual(['json', 'regex', ...unpinned])
    expect(store.rows.map((row) => row.isPinned)).toEqual([
      true,
      true,
      ...unpinned.map(() => false)
    ])
    expect(store.leadingRows(3).map((row) => row.id)).toEqual(['json', 'regex', unpinned[0]])
  })
})
