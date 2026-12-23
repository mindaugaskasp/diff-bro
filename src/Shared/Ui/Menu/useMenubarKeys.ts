import { menubarMoves } from './menubarMoves'
import type { MenubarWiring } from './MenubarWiring'

type KeyHandler = (pressed: KeyboardEvent) => void

interface MenubarKeys {
  // For the bar itself: the arrows, Home, End, Enter, Space and Tab.
  readonly onKeydown: KeyHandler
  // For the window: Escape, F10, and Alt pressed and released alone.
  readonly windowListeners: {
    readonly keydown: KeyHandler
    readonly keyup: KeyHandler
    readonly pointerdown: () => void
    readonly blur: () => void
  }
}

interface BarFocus {
  readonly toggle: () => void
  readonly escape: () => void
}

const isChord = (pressed: KeyboardEvent): boolean =>
  pressed.ctrlKey || pressed.metaKey || pressed.altKey

const isAltAlone = (pressed: KeyboardEvent): boolean =>
  pressed.key === 'Alt' && !pressed.ctrlKey && !pressed.metaKey && !pressed.shiftKey

// Focus is lent to the bar and given back: to what held it before F10 or Alt,
// or, from an open menu, to that menu's button.
function barFocusOf(wiring: MenubarWiring, tops: () => HTMLElement[]): BarFocus {
  const held: { returnTo: Element | null } = { returnTo: null }
  const isInBar = (): boolean => wiring.bar()?.contains(document.activeElement) === true
  const leave = (): void => {
    wiring.open(null)
    wiring.bar()?.querySelector<HTMLElement>(':focus')?.blur()
    if (held.returnTo instanceof HTMLElement) held.returnTo.focus()
    held.returnTo = null
  }
  return {
    toggle: (): void => {
      if (isInBar()) {
        leave()
        return
      }
      held.returnTo = document.activeElement
      tops().at(0)?.focus()
    },
    escape: (): void => {
      const isInside = isInBar()
      const top = tops().find((button) => button.getAttribute('data-menu') === wiring.openId())
      if (top === undefined && isInside) leave()
      if (top === undefined) return
      wiring.open(null)
      if (isInside) top.focus()
    }
  }
}

function windowListenersOf(focus: BarFocus): MenubarKeys['windowListeners'] {
  const alt = { isArmed: false }
  const disarm = (): void => {
    alt.isArmed = false
  }
  return {
    keydown: (pressed): void => {
      alt.isArmed = isAltAlone(pressed)
      if (pressed.key === 'Escape') focus.escape()
      if (pressed.key !== 'F10' || pressed.shiftKey || isChord(pressed)) return
      pressed.preventDefault()
      focus.toggle()
    },
    keyup: (released): void => {
      if (released.key !== 'Alt' || !alt.isArmed) return
      alt.isArmed = false
      released.preventDefault()
      focus.toggle()
    },
    pointerdown: disarm,
    blur: disarm
  }
}

export function useMenubarKeys(wiring: MenubarWiring): MenubarKeys {
  const { tops, movesFor } = menubarMoves(wiring)
  return {
    onKeydown: (pressed): void => {
      if (pressed.key === 'Tab') wiring.open(null)
      if (isChord(pressed) || !(pressed.target instanceof HTMLElement)) return
      const move = movesFor(pressed.target)[pressed.key]
      if (move === undefined) return
      pressed.preventDefault()
      move(pressed.target)
    },
    windowListeners: windowListenersOf(barFocusOf(wiring, tops))
  }
}
