import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { useMenubarKeys } from '../../../../src/Shared/Ui/Menu/useMenubarKeys'

interface Bar {
  readonly nav: HTMLElement
  readonly opened: (string | null)[]
  readonly outside: HTMLButtonElement
  readonly stop: () => void
}

type Tree = readonly (string | readonly [string, Tree])[]

const MENUS: readonly (readonly [string, Tree])[] = [
  ['file', ['New', ['Export', ['HTML', 'Image']], 'Exit']],
  ['edit', ['Swap']]
]

function button(label: string, attributes: Readonly<Record<string, string>>): HTMLButtonElement {
  const made = document.createElement('button')
  made.textContent = label
  for (const [name, set] of Object.entries(attributes)) made.setAttribute(name, set)
  return made
}

function submenu(label: string, rows: Tree): HTMLElement {
  const wrap = document.createElement('div')
  const owner = button(label, { role: 'menuitem', 'aria-haspopup': 'menu' })
  owner.setAttribute('aria-expanded', 'false')
  owner.addEventListener('click', () => {
    const isOpen = owner.getAttribute('aria-expanded') === 'true'
    owner.setAttribute('aria-expanded', String(!isOpen))
  })
  wrap.append(owner, menu(rows))
  return wrap
}

function menu(rows: Tree): HTMLElement {
  const made = document.createElement('div')
  made.setAttribute('role', 'menu')
  for (const row of rows)
    made.append(typeof row === 'string' ? button(row, { role: 'menuitem' }) : submenu(...row))
  return made
}

// Every dropdown is in the document from the start: the keys read only the
// document, and what `open` was asked for is recorded.
function buildBar(hasBar = true): Bar {
  const nav = document.createElement('nav')
  for (const [id, rows] of MENUS) {
    const wrap = document.createElement('div')
    wrap.append(button(id, { 'data-menu': id, role: 'menuitem', 'aria-haspopup': 'menu' }))
    wrap.append(menu(rows))
    nav.append(wrap)
  }
  const bare = document.createElement('div')
  bare.append(button('help', { 'data-menu': 'help', role: 'menuitem', 'aria-haspopup': 'menu' }))
  nav.append(bare)
  const outside = button('outside', {})
  document.body.append(outside, nav)
  const opened: (string | null)[] = [null]
  const keys = useMenubarKeys({
    bar: () => (hasBar ? nav : null),
    openId: () => opened.at(-1) ?? null,
    open: (id) => {
      opened.push(id)
    }
  })
  nav.addEventListener('keydown', keys.onKeydown)
  const heard = keys.windowListeners
  window.addEventListener('keydown', heard.keydown)
  window.addEventListener('keyup', heard.keyup)
  window.addEventListener('pointerdown', heard.pointerdown)
  window.addEventListener('blur', heard.blur)
  const stop = (): void => {
    window.removeEventListener('keydown', heard.keydown)
    window.removeEventListener('keyup', heard.keyup)
    window.removeEventListener('pointerdown', heard.pointerdown)
    window.removeEventListener('blur', heard.blur)
  }
  return { nav, opened, outside, stop }
}

let bar: Bar = buildBar()

afterEach(() => {
  bar.stop()
  document.body.replaceChildren()
})

function buttonNamed(label: string): HTMLButtonElement {
  const found = [...document.body.querySelectorAll('button')].find(
    (candidate) => candidate.textContent === label
  )
  if (!found) throw new Error(`no button named ${label}`)
  return found
}

function press(
  key: string,
  held: KeyboardEventInit = {},
  from: EventTarget | null = document.activeElement
): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...held })
  from?.dispatchEvent(event)
  return event
}

function release(key: string): void {
  window.dispatchEvent(new KeyboardEvent('keyup', { key, cancelable: true }))
}

const focusedLabel = (): string | null => document.activeElement?.textContent ?? null

async function start(label: string, isBarPresent = true): Promise<void> {
  bar.stop()
  document.body.replaceChildren()
  bar = buildBar(isBarPresent)
  buttonNamed(label).focus()
  await nextTick()
}

async function keyPress(key: string, held: KeyboardEventInit = {}): Promise<KeyboardEvent> {
  const event = press(key, held)
  await nextTick()
  return event
}

describe('useMenubarKeys, along the bar', () => {
  it('steps between the menus and wraps, opening none while none is open', async () => {
    await start('file')
    expect((await keyPress('ArrowRight')).defaultPrevented).toBe(true)
    expect(focusedLabel()).toBe('edit')
    await keyPress('ArrowRight')
    await keyPress('ArrowRight')
    expect(focusedLabel()).toBe('file')
    await keyPress('ArrowLeft')
    expect(focusedLabel()).toBe('help')
    expect(bar.opened).toEqual([null])
  })

  it('goes to the first and the last menu on Home and End', async () => {
    await start('edit')
    await keyPress('End')
    expect(focusedLabel()).toBe('help')
    await keyPress('Home')
    expect(focusedLabel()).toBe('file')
  })

  it.each(['ArrowDown', 'Enter', ' '])('opens a menu onto its first row on %j', async (key) => {
    await start('file')
    expect((await keyPress(key)).defaultPrevented).toBe(true)
    expect(bar.opened.at(-1)).toBe('file')
    expect(focusedLabel()).toBe('New')
  })

  it('opens a menu onto its last row on the up arrow', async () => {
    await start('file')
    await keyPress('ArrowUp')
    expect(focusedLabel()).toBe('Exit')
  })

  it('opens the next menu when one is already open, and stays put on one with no rows', async () => {
    await start('file')
    await keyPress('ArrowDown')
    buttonNamed('file').focus()
    await keyPress('ArrowRight')
    expect(bar.opened.at(-1)).toBe('edit')
    expect(focusedLabel()).toBe('Swap')
    await keyPress('ArrowRight')
    expect(bar.opened.at(-1)).toBe('help')
    expect(focusedLabel()).toBe('Swap')
  })
})

describe('useMenubarKeys, inside a menu', () => {
  it('walks the rows of its own menu and wraps, skipping a submenu’s rows', async () => {
    await start('file')
    await keyPress('ArrowDown')
    await keyPress('ArrowDown')
    expect(focusedLabel()).toBe('Export')
    await keyPress('ArrowDown')
    expect(focusedLabel()).toBe('Exit')
    await keyPress('ArrowDown')
    expect(focusedLabel()).toBe('New')
    await keyPress('ArrowUp')
    expect(focusedLabel()).toBe('Exit')
    await keyPress('Home')
    expect(focusedLabel()).toBe('New')
    await keyPress('End')
    expect(focusedLabel()).toBe('Exit')
  })

  it.each(['ArrowRight', 'Enter', ' '])('opens a submenu onto its first row on %j', async (key) => {
    await start('Export')
    expect((await keyPress(key)).defaultPrevented).toBe(true)
    expect(buttonNamed('Export').getAttribute('aria-expanded')).toBe('true')
    expect(focusedLabel()).toBe('HTML')
  })

  it('steps into a submenu the pointer already opened without shutting it', async () => {
    await start('Export')
    buttonNamed('Export').click()
    await keyPress('ArrowRight')
    expect(buttonNamed('Export').getAttribute('aria-expanded')).toBe('true')
    expect(focusedLabel()).toBe('HTML')
  })

  it('closes a submenu on the left arrow, back on the row that opened it', async () => {
    await start('Export')
    await keyPress('ArrowRight')
    await keyPress('ArrowDown')
    expect(focusedLabel()).toBe('Image')
    await keyPress('ArrowLeft')
    expect(buttonNamed('Export').getAttribute('aria-expanded')).toBe('false')
    expect(focusedLabel()).toBe('Export')
  })

  it('crosses to the neighbouring menu from a row that opens nothing', async () => {
    await start('file')
    await keyPress('ArrowDown')
    await keyPress('ArrowRight')
    expect(bar.opened.at(-1)).toBe('edit')
    expect(focusedLabel()).toBe('Swap')
    await keyPress('ArrowLeft')
    expect(bar.opened.at(-1)).toBe('file')
    expect(focusedLabel()).toBe('New')
  })

  it('leaves Enter and Space on an ordinary row to the button itself', async () => {
    await start('New')
    expect((await keyPress('Enter')).defaultPrevented).toBe(false)
    expect((await keyPress(' ')).defaultPrevented).toBe(false)
  })

  it('closes on Tab and lets focus move on', async () => {
    await start('New')
    bar.opened.push('file')
    expect((await keyPress('Tab')).defaultPrevented).toBe(false)
    expect(bar.opened).toEqual([null, 'file', null])
  })

  it('leaves alone a key it has no move for, a chord, and a press on nothing focusable', async () => {
    await start('file')
    expect((await keyPress('a')).defaultPrevented).toBe(false)
    expect((await keyPress('ArrowDown', { ctrlKey: true })).defaultPrevented).toBe(false)
    expect((await keyPress('ArrowDown', { altKey: true })).defaultPrevented).toBe(false)
    expect((await keyPress('ArrowDown', { metaKey: true })).defaultPrevented).toBe(false)
    const text = document.createTextNode('loose')
    bar.nav.append(text)
    expect(press('ArrowDown', {}, text).defaultPrevented).toBe(false)
    expect(bar.opened).toEqual([null])
  })
})

describe('useMenubarKeys, from the window', () => {
  it('closes on Escape, back on the menu’s button when the keys were inside it', async () => {
    await start('file')
    await keyPress('ArrowDown')
    press('Escape', {}, window)
    expect(bar.opened.at(-1)).toBeNull()
    expect(focusedLabel()).toBe('file')
  })

  it('closes a menu the pointer opened without taking focus from the page', async () => {
    await start('outside')
    bar.opened.push('edit')
    press('Escape', {}, window)
    expect(bar.opened.at(-1)).toBeNull()
    expect(focusedLabel()).toBe('outside')
  })

  it('focuses the bar on F10 and gives focus back on a second press or Escape', async () => {
    await start('outside')
    expect(press('F10', {}, window).defaultPrevented).toBe(true)
    expect(focusedLabel()).toBe('file')
    press('F10', {}, window)
    expect(focusedLabel()).toBe('outside')
    press('F10', {}, window)
    press('Escape', {}, window)
    expect(focusedLabel()).toBe('outside')
    press('Escape', {}, window)
    expect(focusedLabel()).toBe('outside')
  })

  it('lets go of a bar it was not sent to, with nowhere to give focus back to', async () => {
    await start('edit')
    press('Escape', {}, window)
    expect(document.activeElement).toBe(document.body)
  })

  it('leaves Shift+F10 to the context menu', async () => {
    await start('outside')
    expect(press('F10', { shiftKey: true }, window).defaultPrevented).toBe(false)
    expect(focusedLabel()).toBe('outside')
  })

  it('focuses the bar when Alt is pressed and released alone', async () => {
    await start('outside')
    press('Alt', {}, window)
    release('Alt')
    expect(focusedLabel()).toBe('file')
    press('Alt', {}, window)
    release('Alt')
    expect(focusedLabel()).toBe('outside')
  })

  it('does not when Alt held a key, a click or another window', async () => {
    await start('outside')
    press('Alt', {}, window)
    press('Tab', { altKey: true }, window)
    release('Alt')
    press('Alt', {}, window)
    window.dispatchEvent(new Event('pointerdown'))
    release('Alt')
    press('Alt', {}, window)
    window.dispatchEvent(new Event('blur'))
    release('Alt')
    press('Alt', { ctrlKey: true }, window)
    release('Alt')
    release('Alt')
    release('Shift')
    expect(focusedLabel()).toBe('outside')
  })

  it('has nowhere to give focus back to when nothing held it', async () => {
    await start('outside')
    buttonNamed('outside').blur()
    press('F10', {}, window)
    expect(focusedLabel()).toBe('file')
    press('F10', {}, window)
    expect(document.activeElement).toBe(document.body)
  })

  it('does nothing before the bar is drawn', async () => {
    await start('file', false)
    await keyPress('ArrowRight')
    press('F10', {}, window)
    press('Escape', {}, window)
    expect(focusedLabel()).toBe('file')
    expect(bar.opened).toEqual([null])
  })
})
