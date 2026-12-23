import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import TabBar from '../../../../../src/Modules/Tabs/Renderer/Components/TabBar.vue'
import { MAX_TABS } from '../../../../../src/Modules/Tabs/Domain/Capacity/maxTabs'
import { type Mounted, type PropsOf, mountComponent } from '../../../../Shared/Ui/mountComponent'
import { type TabsDesk, pairOf, tabsStoreOver } from './tabsStoreOver'

type Bar = Mounted<PropsOf<typeof TabBar>>

const SCROLL_WIDTH = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollWidth')
const revealed: string[] = []

// A track that holds more than it shows while asked to, and a view that scrolls a tab into it.
function layout(isCrowded: boolean): void {
  Object.defineProperty(Element.prototype, 'scrollWidth', {
    configurable: true,
    get(this: Element): number {
      return isCrowded && this.classList.contains('track') ? 900 : 0
    }
  })
}

function reveal(this: Element): void {
  revealed.push(this.textContent.trim())
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', function observer(): object {
    return { observe: (): void => undefined, disconnect: (): void => undefined }
  })
  Element.prototype.scrollIntoView = reveal
})

afterEach(() => {
  vi.unstubAllGlobals()
  revealed.length = 0
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
  if (SCROLL_WIDTH) Object.defineProperty(Element.prototype, 'scrollWidth', SCROLL_WIDTH)
  else Reflect.deleteProperty(Element.prototype, 'scrollWidth')
})

function twoComparisons(): TabsDesk & { readonly ids: string[] } {
  const desk = tabsStoreOver()
  const ids = [
    String(desk.store.open(pairOf('a.txt', 'b.txt'))),
    String(desk.store.open(pairOf('c.txt', 'd.txt')))
  ]
  desk.live.snapshot = pairOf('c.txt', 'd.txt')
  return { ...desk, ids }
}

const namesOf = (bar: Bar): string[] => bar.findAll('.tab .name').map((name) => name.textContent)

const tabOpener = (bar: Bar, index: number): HTMLElement => {
  const found = bar.findAll('.tab-open')[index]
  if (!found) throw new Error(`no tab ${String(index)}`)
  return found
}

describe('TabBar, the strip', () => {
  it('shows nothing until the first tab is open', () => {
    const bar = mountComponent(TabBar, { store: tabsStoreOver().store, mod: 'Ctrl' })
    expect(bar.findAll('.diff-tabs')).toHaveLength(0)
  })

  it('names each tab, marks the one in front, and switches to one clicked', async () => {
    const { store, ids } = twoComparisons()
    const bar = mountComponent(TabBar, { store, mod: 'Ctrl' })
    expect(namesOf(bar)).toEqual(['a ↔ b.txt', 'c ↔ d.txt'])
    expect(bar.findAll('[data-active="true"] .name').map((name) => name.textContent)).toEqual([
      'c ↔ d.txt'
    ])
    expect(tabOpener(bar, 0).dataset['tip']).toBe('a.txt ↔ b.txt — double-click to rename')
    tabOpener(bar, 0).click()
    await bar.settle()
    expect(store.activeId).toBe(ids[0])
    expect(tabOpener(bar, 0).getAttribute('aria-selected')).toBe('true')
  })

  it('marks unsaved work on its close button, and asks before closing it', () => {
    const { store } = twoComparisons()
    const bar = mountComponent(TabBar, { store, mod: 'Ctrl' })
    expect(bar.findAll('.tab-close.unsaved .dirty')).toHaveLength(2)
    const close = bar.find('.tab-close')
    expect(close.getAttribute('aria-label')).toBe('Close a.txt ↔ b.txt')
    close.click()
    expect(store.pendingClose).toHaveLength(1)
  })

  it('asks to close a tab pressed with the middle button', () => {
    const { store, ids } = twoComparisons()
    const bar = mountComponent(TabBar, { store, mod: 'Ctrl' })
    tabOpener(bar, 0).dispatchEvent(new MouseEvent('auxclick', { button: 1, cancelable: true }))
    expect(store.pendingClose).toEqual([ids[0]])
  })

  it('follows the name of the comparison on screen', async () => {
    const desk = twoComparisons()
    const bar = mountComponent(TabBar, { store: desk.store, mod: 'Ctrl' })
    desk.live.snapshot = pairOf('renamed.txt', 'd.txt')
    await bar.settle()
    expect(namesOf(bar)[1]).toBe('renamed ↔ d.txt')
  })
})

describe('TabBar, stepping with the keys', () => {
  it('moves along the strip on Right, taking the focus with it', async () => {
    const { store, ids } = twoComparisons()
    const bar = mountComponent(TabBar, { store, mod: 'Ctrl' })
    store.activate(String(ids[0]))
    await bar.settle()
    const pressed = new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true })
    tabOpener(bar, 0).dispatchEvent(pressed)
    await bar.settle()
    expect(pressed.defaultPrevented).toBe(true)
    expect(store.activeId).toBe(ids[1])
    expect(document.activeElement).toBe(tabOpener(bar, 1))
    expect(bar.find('.track').getAttribute('aria-orientation')).toBe('horizontal')
  })
})

describe('TabBar, as a column', () => {
  it('heads the tabs with their count, gives every row an icon, and steps on Down', async () => {
    const { store, ids } = twoComparisons()
    const bar = mountComponent(TabBar, { store, mod: 'Ctrl', isColumn: true })
    expect(bar.find('.diff-tabs').classList.contains('column')).toBe(true)
    expect(bar.find('.col-head').textContent).toBe('Open2')
    expect(bar.root.querySelectorAll('.tab svg.kind')).toHaveLength(2)
    expect(bar.find('.track').getAttribute('aria-orientation')).toBe('vertical')
    store.activate(String(ids[0]))
    await bar.settle()
    tabOpener(bar, 0).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }))
    await bar.settle()
    expect(store.activeId).toBe(ids[1])
  })

  it('offers to close the tabs above and below, where a strip says left and right', async () => {
    const { store } = twoComparisons()
    const bar = mountComponent(TabBar, { store, mod: 'Ctrl', isColumn: true })
    bar.findAll('.tab')[0]?.dispatchEvent(new MouseEvent('contextmenu', { cancelable: true }))
    await bar.settle()
    expect(bar.findAll('.ctx-item').map((row) => row.textContent.trim())).toEqual([
      'Close',
      'Close Others',
      'Close Above',
      'Close Below',
      'Close All'
    ])
  })
})

describe('TabBar, a snippet tab', () => {
  it('carries a code icon, can be dragged out, and is not renamed in the strip', async () => {
    const { store } = tabsStoreOver()
    const id = String(store.openSnippet({ id: null, initialName: 'notes' }, 'notes'))
    const bar = mountComponent(TabBar, { store, mod: 'Ctrl' })
    const tab = bar.find('.tab')
    expect([tab.getAttribute('draggable'), tab.querySelectorAll('svg.kind').length]).toEqual([
      'true',
      1
    ])
    const dragged = new Event('dragstart')
    tab.dispatchEvent(dragged)
    expect(bar.emissions('drag')).toEqual([[dragged, id]])
    tabOpener(bar, 0).dispatchEvent(new MouseEvent('dblclick'))
    await bar.settle()
    expect(bar.findAll('.tab-rename')).toHaveLength(0)
  })
})

async function startRenaming(bar: Bar): Promise<HTMLInputElement> {
  tabOpener(bar, 0).dispatchEvent(new MouseEvent('dblclick'))
  await bar.settle()
  return bar.find('.tab-rename', HTMLInputElement)
}

describe('TabBar, renaming', () => {
  it('names a tab on Enter, starting from its name', async () => {
    const { store, ids } = twoComparisons()
    const bar = mountComponent(TabBar, { store, mod: 'Ctrl' })
    const field = await startRenaming(bar)
    expect([field.value, field.getAttribute('aria-label')]).toEqual([
      'a.txt ↔ b.txt',
      'Rename a.txt ↔ b.txt'
    ])
    field.value = 'mine'
    field.dispatchEvent(new Event('input'))
    field.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter' }))
    await bar.settle()
    expect(store.tabs.find((tab) => tab.id === ids[0])?.customTitle).toBe('mine')
    expect(namesOf(bar)[0]).toBe('mine')
  })

  it('names a tab once, though the field loses focus as Enter takes it away', async () => {
    const { store, ids } = twoComparisons()
    const renames = vi.spyOn(store, 'rename')
    const bar = mountComponent(TabBar, { store, mod: 'Ctrl' })
    const field = await startRenaming(bar)
    field.value = 'once'
    field.dispatchEvent(new Event('input'))
    field.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter' }))
    field.dispatchEvent(new FocusEvent('blur'))
    expect(renames.mock.calls).toEqual([[ids[0], 'once']])
  })

  it('keeps the name on Escape, and names it when the field loses focus', async () => {
    const { store } = twoComparisons()
    const bar = mountComponent(TabBar, { store, mod: 'Ctrl' })
    const field = await startRenaming(bar)
    field.value = 'dropped'
    field.dispatchEvent(new Event('input'))
    field.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }))
    await bar.settle()
    expect(namesOf(bar)[0]).toBe('a ↔ b.txt')
    const again = await startRenaming(bar)
    again.value = 'kept'
    again.dispatchEvent(new Event('input'))
    again.dispatchEvent(new FocusEvent('blur'))
    await bar.settle()
    expect(namesOf(bar)[0]).toBe('kept')
  })
})

describe('TabBar, the menu of a tab', () => {
  it('opens where the tab was right-clicked, and closes what the action picked closes', async () => {
    const { store, ids } = twoComparisons()
    const bar = mountComponent(TabBar, { store, mod: 'Ctrl' })
    bar
      .findAll('.tab')[0]
      ?.dispatchEvent(new MouseEvent('contextmenu', { clientX: 30, clientY: 20, cancelable: true }))
    await bar.settle()
    const others = bar.findAll('.ctx-item').find((row) => row.textContent.trim() === 'Close Others')
    others?.dispatchEvent(new MouseEvent('mousemove'))
    await bar.settle()
    expect(others?.classList.contains('hot')).toBe(true)
    others?.click()
    await bar.settle()
    expect(bar.findAll('.ctx')).toHaveLength(0)
    expect(store.pendingClose).toEqual([ids[1]])
  })

  it('runs an action once, though its row is pressed again before the menu is gone', async () => {
    const { store, ids } = twoComparisons()
    const bar = mountComponent(TabBar, { store, mod: 'Ctrl' })
    bar.findAll('.tab')[1]?.dispatchEvent(new MouseEvent('contextmenu', { cancelable: true }))
    await bar.settle()
    const actions = vi.spyOn(store, 'requestMenuAction')
    const close = bar.findAll('.ctx-item').find((row) => row.textContent.trim() === 'Close')
    close?.click()
    close?.click()
    expect(actions.mock.calls).toEqual([[ids[1], 'close']])
  })

  it('opens from the keyboard on Shift+F10 with the first row lit, and is walked by keys', async () => {
    const { store, ids } = twoComparisons()
    const bar = mountComponent(TabBar, { store, mod: 'Ctrl' })
    tabOpener(bar, 1).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'F10', shiftKey: true, cancelable: true })
    )
    await bar.settle()
    expect(bar.findAll('.ctx-item.hot').map((row) => row.textContent.trim())).toEqual(['Close'])
    bar.find('.ctx').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    await bar.settle()
    expect(store.pendingClose).toEqual([ids[1]])
  })

  it('opens on the menu key, and closes on a press outside it', async () => {
    const { store } = twoComparisons()
    const bar = mountComponent(TabBar, { store, mod: 'Ctrl' })
    tabOpener(bar, 0).dispatchEvent(new KeyboardEvent('keydown', { key: 'ContextMenu' }))
    await bar.settle()
    expect(bar.findAll('.ctx')).toHaveLength(1)
    bar.find('.ctx-backdrop').dispatchEvent(new PointerEvent('pointerdown'))
    await bar.settle()
    expect(bar.findAll('.ctx')).toHaveLength(0)
  })

  it('opens on no other key', async () => {
    const { store } = twoComparisons()
    const bar = mountComponent(TabBar, { store, mod: 'Ctrl' })
    tabOpener(bar, 0).dispatchEvent(new KeyboardEvent('keydown', { key: 'F10' }))
    tabOpener(bar, 0).dispatchEvent(new KeyboardEvent('keydown', { key: 'a', shiftKey: true }))
    await bar.settle()
    expect(bar.findAll('.ctx')).toHaveLength(0)
  })
})

describe('TabBar, room for more', () => {
  it('starts a new comparison while there is room', async () => {
    const { store } = twoComparisons()
    const bar = mountComponent(TabBar, { store, mod: 'Ctrl' })
    const add = bar.find('button.add')
    expect(add.dataset['tip']).toBe('Start something new (Ctrl+Shift+T)')
    add.click()
    await bar.settle()
    expect(store.tabs).toHaveLength(3)
  })

  it('says why no more can open once the strip is full', () => {
    const { store } = tabsStoreOver()
    for (let index = 0; index < MAX_TABS; index += 1)
      store.open(pairOf(`${String(index)}.txt`, 'b'))
    const bar = mountComponent(TabBar, { store, mod: 'Ctrl' })
    const add = bar.find('button.add')
    expect(add.hasAttribute('disabled')).toBe(true)
    expect(add.dataset['tip']).toContain(String(MAX_TABS))
  })
})

describe('TabBar, a strip with tabs off screen', () => {
  it('shows arrows that step through the tabs, each off at its end', async () => {
    layout(true)
    const { store, ids } = twoComparisons()
    const bar = mountComponent(TabBar, { store, mod: 'Ctrl' })
    await bar.settle()
    const [back, ahead] = [bar.find('.scroll-left'), bar.find('.scroll-right')]
    expect([back.hasAttribute('disabled'), ahead.hasAttribute('disabled')]).toEqual([false, true])
    back.click()
    await bar.settle()
    expect(store.activeId).toBe(ids[0])
    expect(revealed.at(-1)).toContain('a ↔ b.txt')
    expect([back.hasAttribute('disabled'), ahead.hasAttribute('disabled')]).toEqual([true, false])
    ahead.click()
    expect(store.activeId).toBe(ids[1])
  })

  it('goes nowhere on a second press that lands before the strip redraws at its end', async () => {
    layout(true)
    const { store, ids } = twoComparisons()
    const bar = mountComponent(TabBar, { store, mod: 'Ctrl' })
    await bar.settle()
    const switches = vi.spyOn(store, 'activate')
    bar.find('.scroll-left').click()
    bar.find('.scroll-left').click()
    expect(switches.mock.calls).toEqual([[ids[0]]])
  })

  it('measures again as the track scrolls and as tabs come and go', async () => {
    layout(false)
    const { store } = twoComparisons()
    const bar = mountComponent(TabBar, { store, mod: 'Ctrl' })
    expect(bar.findAll('.scroll')).toHaveLength(0)
    layout(true)
    bar.find('.track').dispatchEvent(new Event('scroll'))
    await bar.settle()
    expect(bar.findAll('.scroll')).toHaveLength(2)
    layout(false)
    store.open(pairOf('e.txt', 'f.txt'))
    await bar.settle()
    expect(bar.findAll('.scroll')).toHaveLength(0)
  })
})
