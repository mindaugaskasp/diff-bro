import { beforeEach, describe, expect, it } from 'vitest'
import { trapTab } from '../../../../src/Shared/Ui/Dialog/trapTab'

function shellWith(...tags: readonly string[]): { shell: HTMLElement; stops: HTMLElement[] } {
  const shell = document.createElement('div')
  const stops = tags.map((tag) => {
    const stop = document.createElement(tag)
    // jsdom lays nothing out, so every element reads as hidden unless told otherwise.
    Object.defineProperty(stop, 'offsetParent', { value: shell, configurable: true })
    shell.append(stop)
    return stop
  })
  document.body.replaceChildren(shell)
  return { shell, stops }
}

const tab = (isShifted = false): KeyboardEvent =>
  new KeyboardEvent('keydown', { key: 'Tab', shiftKey: isShifted, cancelable: true })

beforeEach(() => {
  document.body.replaceChildren()
})

describe('trapTab', () => {
  it('wraps Tab from the last stop to the first, and Shift+Tab from the first to the last', () => {
    const { shell, stops } = shellWith('button', 'input', 'button')
    stops[2]?.focus()
    const forward = tab()
    trapTab(forward, shell)
    expect(document.activeElement).toBe(stops[0])
    expect(forward.defaultPrevented).toBe(true)
    const back = tab(true)
    trapTab(back, shell)
    expect(document.activeElement).toBe(stops[2])
    expect(back.defaultPrevented).toBe(true)
  })

  it('leaves a Tab that stays inside the shell alone', () => {
    const { shell, stops } = shellWith('button', 'input', 'button')
    stops[1]?.focus()
    const forward = tab()
    const back = tab(true)
    trapTab(forward, shell)
    trapTab(back, shell)
    expect(document.activeElement).toBe(stops[1])
    expect(forward.defaultPrevented || back.defaultPrevented).toBe(false)
  })

  it('wraps Shift+Tab from the shell itself, which holds focus when nothing else would', () => {
    const { shell, stops } = shellWith('button', 'button')
    shell.tabIndex = -1
    shell.focus()
    const back = tab(true)
    trapTab(back, shell)
    expect(document.activeElement).toBe(stops[1])
    expect(back.defaultPrevented).toBe(true)
  })

  it('pulls focus in when it is outside the shell and Shift+Tab is pressed', () => {
    const { shell, stops } = shellWith('button', 'button')
    const outside = document.createElement('button')
    document.body.append(outside)
    outside.focus()
    trapTab(tab(true), shell)
    expect(document.activeElement).toBe(stops[1])
  })

  it('skips what is disabled, hidden or taken out of the tab order', () => {
    const { shell, stops } = shellWith('button', 'button', 'div', 'button')
    stops[1]?.setAttribute('disabled', '')
    stops[2]?.setAttribute('tabindex', '-1')
    Object.defineProperty(stops[3], 'offsetParent', { value: null })
    stops[0]?.focus()
    const forward = tab()
    trapTab(forward, shell)
    expect(document.activeElement).toBe(stops[0])
    expect(forward.defaultPrevented).toBe(true)
  })

  it('does nothing in a shell with nowhere to stop', () => {
    const { shell } = shellWith('div', 'span')
    const pressed = tab()
    trapTab(pressed, shell)
    expect(pressed.defaultPrevented).toBe(false)
  })
})
