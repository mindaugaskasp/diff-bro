import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type Ref, createApp, effectScope, h, nextTick, ref } from 'vue'
import {
  AUTOSAVE_MS,
  DRAG_TYPE,
  type KeyPress,
  appUpdate,
  autosave,
  inlineEdit,
  listenForUpdate,
  sessionPersistence,
  startTabDrag,
  tabContextMenu,
  tabOverflow,
  tabScroll,
  useDiffStore,
  useTabsStore
} from './composablesSubject'
import { type TabContent, registerTabContent, unregisterTabContent } from './rulesSubject'

const side = (name: string): { path: string; name: string; content: string } => ({
  path: `/tmp/${name}`,
  name,
  content: 'x'
})

const editing = (
  flags: { isEditing?: boolean; isDirty?: boolean; isMasked?: boolean; isNew?: boolean } = {}
): { state: Parameters<typeof inlineEdit>[0]; edit: ReturnType<typeof inlineEdit> } => {
  const state = {
    editMode: ref(flags.isEditing ?? false),
    isDirty: ref(flags.isDirty ?? false),
    masked: ref(flags.isMasked ?? false),
    isNew: ref(flags.isNew ?? false)
  }
  return { state, edit: inlineEdit(state) }
}
const popover = (className: string): HTMLElement =>
  Object.assign(document.createElement('div'), { className })
const dialog = (): HTMLElement => {
  const owner = document.createElement('div')
  owner.setAttribute('role', 'dialog')
  return owner
}
const escape = (over: Partial<KeyPress> = {}): KeyPress => ({
  key: 'Escape',
  target: document.body,
  ...over
})

describe('a snippet document, entered by its content', () => {
  it('starts editing at a press on the content', () => {
    const { state, edit } = editing()
    edit.onContentPointerDown()
    expect(state.editMode.value).toBe(true)
  })

  it('is not edited while it is a masked secret', () => {
    const { state, edit } = editing({ isMasked: true })
    edit.onContentPointerDown()
    expect(state.editMode.value).toBe(false)
  })
})

describe('a snippet document, left with Escape', () => {
  it('stops editing where nothing changed, even where the editor marked the key handled', () => {
    for (const pressed of [escape(), escape({ ['defaultPrevented']: true })]) {
      const { state, edit } = editing({ isEditing: true })
      edit.onKeydown(pressed)
      expect(state.editMode.value).toBe(false)
    }
  })

  it('stays with unsaved changes, and a new snippet has nothing to go back to', () => {
    for (const flags of [{ isDirty: true }, { isNew: true }]) {
      const { state, edit } = editing({ isEditing: true, ...flags })
      edit.onKeydown(escape())
      expect(state.editMode.value).toBe(true)
    }
  })

  it('leaves the key to an open find or suggestion widget in the document', () => {
    const { state, edit } = editing({ isEditing: true })
    const page = document.createElement('section')
    page.append(Object.assign(document.createElement('div'), { className: 'find-widget visible' }))
    edit.onKeydown(escape({ currentTarget: page }))
    expect(state.editMode.value).toBe(true)
    page.replaceChildren(Object.assign(document.createElement('div'), { className: 'find-widget' }))
    edit.onKeydown(escape({ currentTarget: page }))
    expect(state.editMode.value).toBe(false)
  })

  it('leaves the key to a popover or a dialog it was pressed in', () => {
    for (const owner of [popover('tag-pop'), popover('tt-pop'), dialog()]) {
      const { state, edit } = editing({ isEditing: true })
      document.body.append(owner)
      edit.onKeydown(escape({ target: owner }))
      expect(state.editMode.value).toBe(true)
      owner.remove()
    }
  })

  it('takes no other key, and no Escape while it is only being read', () => {
    const { state, edit } = editing({ isEditing: true })
    edit.onKeydown(escape({ key: 'a' }))
    expect(state.editMode.value).toBe(true)
    const reading = editing()
    reading.edit.onKeydown(escape({ target: null }))
    expect(reading.state.editMode.value).toBe(false)
  })
})

const watching = (
  flags: { isNew?: boolean; isDirty?: boolean; isEditing?: boolean; canSave?: boolean } = {}
): { save: ReturnType<typeof vi.fn>; scope: ReturnType<typeof effectScope> } => {
  const save = vi.fn()
  const scope = effectScope()
  scope.run(() => {
    autosave({
      isNew: ref(flags.isNew ?? false),
      isDirty: ref(flags.isDirty ?? true),
      editMode: ref(flags.isEditing ?? true),
      canSave: ref(flags.canSave ?? true),
      save
    })
  })
  return { save, scope }
}

describe('a saved snippet being edited', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('is saved every five seconds', () => {
    const { save } = watching()
    expect(AUTOSAVE_MS).toBe(5000)
    vi.advanceTimersByTime(4999)
    expect(save).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(save).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(5000)
    expect(save).toHaveBeenCalledTimes(2)
  })

  it('is left alone while new, unchanged, only read, or not fit to save', () => {
    for (const flags of [
      { isNew: true },
      { isDirty: false },
      { isEditing: false },
      { canSave: false }
    ]) {
      const { save } = watching(flags)
      vi.advanceTimersByTime(20_000)
      expect(save).not.toHaveBeenCalled()
    }
  })

  it('is no longer saved once its document is gone', () => {
    const { save, scope } = watching()
    scope.stop()
    vi.advanceTimersByTime(10_000)
    expect(save).not.toHaveBeenCalled()
  })
})

describe('the tab strip, as wide as its track', () => {
  const resized: (() => void)[] = []
  const mounted: { unmount: () => void }[] = []

  const mountStrip = (
    activeId: Ref<string>,
    widths = { scroll: 100, client: 100 }
  ): { scrolled: string[]; strip: ReturnType<typeof tabOverflow> | null } => {
    vi.stubGlobal('ResizeObserver', function observer(listener: () => void): object {
      resized.push(listener)
      return {
        observe: (): void => void resized.push(() => undefined),
        disconnect: (): void => void resized.splice(0)
      }
    })
    const seen: { scrolled: string[]; strip: ReturnType<typeof tabOverflow> | null } = {
      scrolled: [],
      strip: null
    }
    const app = createApp({
      setup(): () => unknown {
        const track = ref<HTMLElement | null>(null)
        seen.strip = tabOverflow(track, () => activeId.value)
        return () =>
          h(
            'div',
            {
              ref: track,
              onVnodeBeforeMount: (node: { el: unknown }) => {
                Object.defineProperties(node.el, {
                  scrollWidth: { value: widths.scroll },
                  clientWidth: { value: widths.client }
                })
              }
            },
            ['a', 'b'].map((id) =>
              h('div', {
                key: id,
                'data-active': String(id === activeId.value),
                onVnodeMounted: (node: { el: unknown }) => {
                  Object.assign(node.el ?? {}, { scrollIntoView: () => seen.scrolled.push(id) })
                }
              })
            )
          )
      }
    })
    app.mount(document.body.appendChild(document.createElement('div')))
    mounted.push(app)
    return seen
  }

  afterEach(() => {
    for (const app of mounted.splice(0)) app.unmount()
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
  })

  it('brings the tab in front back into view when the track changes width', () => {
    const seen = mountStrip(ref('a'))
    resized[0]?.()
    expect(seen.scrolled).toEqual(['a'])
  })

  it('shows the tab now in front in the flush that marks it so', async () => {
    const activeId = ref('a')
    const seen = mountStrip(activeId)
    activeId.value = 'b'
    await nextTick()
    expect(seen.scrolled).toEqual(['b'])
  })

  it('knows from the first measure whether tabs are off screen', () => {
    expect(mountStrip(ref('a')).strip?.isOverflowing.value).toBe(false)
    expect(mountStrip(ref('a'), { scroll: 400, client: 100 }).strip?.isOverflowing.value).toBe(true)
  })

  it('stops watching the track once the strip is gone', () => {
    mountStrip(ref('a'))
    expect(resized).toHaveLength(2)
    mounted.splice(0)[0]?.unmount()
    expect(resized).toHaveLength(0)
  })
})

const keyPress = (key: string): { key: string; preventDefault: ReturnType<typeof vi.fn> } => ({
  key,
  preventDefault: vi.fn()
})

const THREE_TABS = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]

describe('the menu of a tab', () => {
  beforeEach(() => {
    vi.stubGlobal('innerWidth', 800)
    vi.stubGlobal('innerHeight', 600)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('is shut until it is opened on a tab, and lists what may be closed from there', () => {
    const menu = tabContextMenu(() => THREE_TABS)
    expect([menu.isOpen.value, menu.items.value, menu.cursor.value]).toEqual([false, [], -1])
    menu.show('b', { x: 40, y: 30 })
    expect([menu.isOpen.value, menu.anchorId.value, menu.at.value, menu.cursor.value]).toEqual([
      true,
      'b',
      { x: 40, y: 30 },
      -1
    ])
    expect(menu.items.value.map((row) => row.action ?? '—')).toEqual([
      'close',
      'close-others',
      'close-left',
      'close-right',
      '—',
      'close-all'
    ])
  })

  it('stays shut for a tab that is gone', () => {
    const menu = tabContextMenu(() => THREE_TABS)
    menu.show('gone', { x: 40, y: 30 }, true)
    expect([menu.isOpen.value, menu.anchorId.value, menu.cursor.value]).toEqual([false, null, -1])
  })

  it('is kept inside the window, by its own width and the height of its rows', () => {
    const menu = tabContextMenu(() => THREE_TABS)
    menu.show('b', { x: 790, y: 590 })
    expect(menu.at.value).toEqual({ x: 800 - 232 - 4, y: 600 - (10 + 5 * 26 + 11) - 4 })
  })

  it('opened from the keyboard starts on its first row, and moves past what is off', () => {
    const menu = tabContextMenu(() => THREE_TABS)
    menu.show('a', { x: 0, y: 0 }, true)
    expect(menu.cursor.value).toBe(0)
    menu.move(1)
    menu.move(1)
    expect(menu.items.value[menu.cursor.value]?.action).toBe('close-right')
    menu.move(-1)
    expect(menu.items.value[menu.cursor.value]?.action).toBe('close-others')
  })

  it('is walked with the arrows, Home and End, and shut with Escape', () => {
    const menu = tabContextMenu(() => THREE_TABS)
    const run = vi.fn()
    const press = (key: string): ReturnType<typeof keyPress> => {
      const event = keyPress(key)
      menu.keyHandler(run)(event)
      return event
    }
    menu.show('b', { x: 0, y: 0 })
    expect(press('ArrowDown').preventDefault).toHaveBeenCalledTimes(1)
    expect(menu.cursor.value).toBe(0)
    press('ArrowDown')
    press('ArrowUp')
    expect(menu.cursor.value).toBe(0)
    press('End')
    expect(menu.items.value[menu.cursor.value]?.action).toBe('close-all')
    press('Home')
    expect(menu.cursor.value).toBe(0)
    expect(press('x').preventDefault).not.toHaveBeenCalled()
    press('Escape')
    expect([menu.isOpen.value, menu.cursor.value, run.mock.calls]).toEqual([false, -1, []])
    expect(press('ArrowDown').preventDefault).not.toHaveBeenCalled()
  })

  it('runs the row under the cursor at Enter or Space, once it has shut', async () => {
    for (const key of ['Enter', ' ']) {
      const menu = tabContextMenu(() => THREE_TABS)
      const run = vi.fn(() => menu.isOpen.value)
      menu.show('b', { x: 0, y: 0 }, true)
      menu.move(1)
      const event = keyPress(key)
      menu.keyHandler(run)(event)
      expect([menu.isOpen.value, run.mock.calls.length]).toEqual([false, 0])
      await nextTick()
      expect(run.mock.calls).toEqual([['b', 'close-others']])
      expect(run.mock.results[0]?.value).toBe(false)
      expect(event.preventDefault).toHaveBeenCalledTimes(1)
    }
  })

  it('runs nothing where the cursor is on no row', async () => {
    const menu = tabContextMenu(() => THREE_TABS)
    const run = vi.fn()
    menu.show('b', { x: 0, y: 0 })
    const event = keyPress('Enter')
    menu.keyHandler(run)(event)
    await nextTick()
    expect([run.mock.calls, menu.isOpen.value, event.preventDefault.mock.calls]).toEqual([
      [],
      true,
      []
    ])
  })
})

const dragOf = (): {
  preventDefault: ReturnType<typeof vi.fn>
  carried: Record<string, string>
  ['dataTransfer']: object
} => {
  const carried: Record<string, string> = {}
  return {
    preventDefault: vi.fn(),
    carried,
    ['dataTransfer']: {
      setData: (type: string, held: string): void => void Object.assign(carried, { [type]: held })
    }
  }
}

const heldBy = (isSecret: boolean): (() => TabContent) => {
  const content = {
    name: 'Notes',
    content: 'body',
    language: 'plaintext',
    isSecret,
    snippetId: null
  }
  return () => content
}

describe('a snippet tab, dragged', () => {
  afterEach(() => {
    unregisterTabContent('t1')
  })

  it('carries the id of its tab, never the text', () => {
    registerTabContent('t1', heldBy(false))
    const drag = dragOf()
    startTabDrag(drag, 't1')
    expect([drag.carried, drag.preventDefault.mock.calls]).toEqual([{ [DRAG_TYPE]: 't1' }, []])
  })

  it('does not start for a secret one, or a tab that is not mounted', () => {
    registerTabContent('t1', heldBy(true))
    for (const id of ['t1', 'nope']) {
      const drag = dragOf()
      startTabDrag(drag, id)
      expect([drag.carried, drag.preventDefault.mock.calls.length]).toEqual([{}, 1])
    }
  })
})

describe('the place a tab was scrolled to', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
  })

  it('is put back once, when its comparison is laid out', () => {
    const tabs = useTabsStore()
    tabs.init()
    Object.assign(tabs.activeTab ?? {}, { scrollTop: 640 })
    const restore = tabScroll()
    const pane = { setScrollTop: vi.fn() }
    restore(pane)
    restore(pane)
    expect(pane.setScrollTop.mock.calls).toEqual([[640]])
  })

  it('is the top for a tab never scrolled, and follows the tab in front', async () => {
    const tabs = useTabsStore()
    tabs.init()
    const restore = tabScroll()
    const pane = { setScrollTop: vi.fn() }
    restore(pane)
    expect(pane.setScrollTop).not.toHaveBeenCalled()
    const first = String(tabs.activeId)
    Object.assign(tabs.activeTab ?? {}, { scrollTop: 320 })
    tabs.open({ mode: 'files', left: side('a.txt'), right: side('b.txt') }, { reuseBlank: false })
    await nextTick()
    restore(pane)
    expect(pane.setScrollTop).not.toHaveBeenCalled()
    Object.assign(tabs.tabs[0] ?? {}, { scrollTop: 320 })
    tabs.activate(first)
    await nextTick()
    restore(pane)
    expect(pane.setScrollTop.mock.calls).toEqual([[320]])
  })
})

describe('the session, written as work goes on', () => {
  const delayMs = 10
  const disk: { session: string | null; seals: number } = { session: null, seals: 0 }
  const settle = async (): Promise<void> => {
    await nextTick()
    await vi.advanceTimersByTimeAsync(delayMs)
  }

  beforeEach(() => {
    vi.useFakeTimers()
    setActivePinia(createPinia())
    localStorage.clear()
    Object.assign(disk, { session: null, seals: 0 })
    Reflect.set(window, 'api', {
      sealText: async ({ plaintext }: { plaintext: string }) => {
        disk.seals += 1
        return Promise.resolve({ ok: true, value: { iv: 'iv', data: plaintext } })
      },
      storeLoad: () => disk.session,
      storeSave: (_name: string, contents: string): void => {
        disk.session = contents
      }
    })
    const tabs = useTabsStore()
    tabs.init()
    tabs.isSessionRead = true
  })
  afterEach(() => {
    vi.useRealTimers()
    Reflect.deleteProperty(window, 'api')
  })

  it('is written once a change has settled, and a burst of edits is one write', async () => {
    const comparison = useDiffStore()
    sessionPersistence({ delay: delayMs })
    comparison.pasteLeft = 'first'
    await nextTick()
    expect(disk.session).toBeNull()
    for (const text of ['t', 'ty', 'typ', 'type']) {
      comparison.pasteLeft = text
      await nextTick()
      await vi.advanceTimersByTimeAsync(delayMs / 2)
    }
    await settle()
    expect(disk.seals).toBe(1)
    expect(disk.session).toContain('type')
  })

  it('is not written for what is no part of the comparison', async () => {
    const comparison = useDiffStore()
    sessionPersistence({ delay: delayMs })
    comparison.showNotice('saved')
    comparison.stats = { additions: 1, deletions: 0 }
    await settle()
    expect(disk.seals).toBe(0)
  })

  it('follows a tab being named, opened and saved', async () => {
    const comparison = useDiffStore()
    const tabs = useTabsStore()
    sessionPersistence({ delay: delayMs })
    comparison.left = side('a.txt')
    comparison.right = side('b.txt')
    await settle()
    tabs.rename(String(tabs.activeId), 'prod vs staging')
    await settle()
    expect(disk.session).toContain('prod vs staging')
    tabs.newTab()
    await settle()
    expect(disk.seals).toBe(3)
    tabs.activate(String(tabs.tabs[0]?.id))
    await settle()
    comparison.markSaved()
    await settle()
    expect(disk.seals).toBe(5)
  })

  it('is written at once when asked, and at the window going where a write is waiting', async () => {
    const comparison = useDiffStore()
    const { flush } = sessionPersistence({ delay: delayMs })
    window.dispatchEvent(new Event('beforeunload'))
    await vi.advanceTimersByTimeAsync(0)
    expect(disk.seals).toBe(0)
    comparison.pasteRight = 'unsaved'
    await nextTick()
    await flush()
    expect(disk.session).toContain('unsaved')
    await settle()
    expect(disk.seals).toBe(1)
    comparison.pasteRight = 'going'
    await nextTick()
    window.dispatchEvent(new Event('beforeunload'))
    await vi.advanceTimersByTimeAsync(0)
    expect(disk.session).toContain('going')
  })

  it('is left alone once the watching is stopped', async () => {
    const comparison = useDiffStore()
    const { stop } = sessionPersistence({ delay: delayMs })
    comparison.pasteLeft = 'waiting'
    await nextTick()
    stop()
    comparison.pasteLeft = 'after'
    await settle()
    window.dispatchEvent(new Event('beforeunload'))
    await settle()
    expect(disk.seals).toBe(0)
  })
})

const openDraft = (): string => {
  const tabs = useTabsStore()
  const id = String(tabs.openSnippet({ id: null }))
  tabs.setSnippetMeta(id, { dirty: true })
  return id
}

describe('a newer build under the running app', () => {
  const main: { announce: (version: string) => void; calls: string[] } = {
    announce: () => undefined,
    calls: []
  }

  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    main.calls.length = 0
    Reflect.set(window, 'api', {
      onAppUpdated: (listener: (version: string) => void): void => {
        main.announce = listener
      },
      relaunch: async () => Promise.resolve(main.calls.push('relaunch'))
    })
    useTabsStore().init()
    listenForUpdate()
  })
  afterEach(() => {
    appUpdate().dismiss()
    Reflect.deleteProperty(window, 'api')
  })

  it('is not spoken of until main reports it', () => {
    expect(appUpdate().version.value).toBeNull()
    main.announce('0.11.0')
    expect([appUpdate().version.value, appUpdate().isBlocked.value]).toEqual(['0.11.0', false])
  })

  it('is restarted into once the session is written', async () => {
    const tabs = useTabsStore()
    vi.spyOn(tabs, 'saveSession').mockImplementation(async () => {
      main.calls.push('save')
      return Promise.resolve()
    })
    main.announce('0.11.0')
    await appUpdate().restart()
    expect(main.calls).toEqual(['save', 'relaunch'])
  })

  it('waits while a snippet has unsaved changes, and puts that snippet in front', async () => {
    const draft = openDraft()
    const tabs = useTabsStore()
    tabs.newTab()
    main.announce('0.11.0')
    const update = appUpdate()
    await update.restart()
    expect([main.calls, update.isBlocked.value, tabs.activeId]).toEqual([[], true, draft])
    main.announce('0.11.1')
    expect([update.version.value, update.isBlocked.value]).toEqual(['0.11.1', false])
  })

  it('is put out of sight, with its refusal, when dismissed', async () => {
    openDraft()
    main.announce('0.11.0')
    const update = appUpdate()
    await update.restart()
    update.dismiss()
    expect([update.version.value, update.isBlocked.value]).toEqual([null, false])
  })
})
