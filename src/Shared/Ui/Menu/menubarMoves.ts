import { nextTick } from 'vue'
import { menuItemsOf } from './menuItemsOf'
import type { MenubarWiring } from './MenubarWiring'

type Move = (from: HTMLElement) => void
type Moves = Readonly<Record<string, Move>>
type Edge = 0 | -1
type Enter = (opener: HTMLElement, edge: Edge) => Promise<void>

const menuOf = (row: HTMLElement): Element | null => row.closest('[role="menu"]')

const popupRows = (opener: HTMLElement): HTMLElement[] =>
  menuItemsOf(opener.parentElement?.querySelector('[role="menu"]'))

const neighbour = (
  rows: readonly HTMLElement[],
  from: HTMLElement,
  delta: number
): HTMLElement | undefined => rows.at((rows.indexOf(from) + delta) % rows.length)

function hasClosedSubmenu(row: HTMLElement): boolean {
  const opener = menuOf(row)?.parentElement?.querySelector(':scope > [aria-haspopup]')
  if (!(opener instanceof HTMLElement) || opener.hasAttribute('data-menu')) return false
  opener.click()
  opener.focus()
  return true
}

const topsOf = (wiring: MenubarWiring): HTMLElement[] => [
  ...(wiring.bar()?.querySelectorAll<HTMLElement>('[data-menu]') ?? [])
]

// A menu's button opens its menu; a submenu's row is clicked open unless the
// pointer already opened it. Focus lands once the rows are drawn.
function enterOf(wiring: MenubarWiring): Enter {
  return async (opener, edge) => {
    const id = opener.getAttribute('data-menu')
    if (id !== null) wiring.open(id)
    else if (opener.getAttribute('aria-expanded') !== 'true') opener.click()
    await nextTick()
    popupRows(opener).at(edge)?.focus()
  }
}

function acrossOf(wiring: MenubarWiring, enter: Enter): (delta: number) => Move {
  return (delta) =>
    (from): void => {
      const all = topsOf(wiring)
      const own = all.findIndex((top) => top.parentElement?.contains(from))
      const next = all.at((own + delta) % all.length)
      if (next === undefined) return
      if (wiring.openId() === null) next.focus()
      else void enter(next, 0)
    }
}

function rowMovesOf(across: (delta: number) => Move): Moves {
  return {
    ['ArrowDown']: (from) => neighbour(menuItemsOf(menuOf(from)), from, 1)?.focus(),
    ['ArrowUp']: (from) => neighbour(menuItemsOf(menuOf(from)), from, -1)?.focus(),
    ['Home']: (from) => menuItemsOf(menuOf(from)).at(0)?.focus(),
    ['End']: (from) => menuItemsOf(menuOf(from)).at(-1)?.focus(),
    ['ArrowRight']: across(1),
    ['ArrowLeft']: (from): void => {
      if (!hasClosedSubmenu(from)) across(-1)(from)
    }
  }
}

function topMovesOf(
  wiring: MenubarWiring,
  into: (edge: Edge) => Move,
  across: (delta: number) => Move
): Moves {
  return {
    ['Enter']: into(0),
    [' ']: into(0),
    ['ArrowDown']: into(0),
    ['ArrowUp']: into(-1),
    ['ArrowRight']: across(1),
    ['ArrowLeft']: across(-1),
    ['Home']: () => topsOf(wiring).at(0)?.focus(),
    ['End']: () => topsOf(wiring).at(-1)?.focus()
  }
}

// The WAI-ARIA menubar moves, by where the key was pressed: on a menu's
// button, on a row that opens a submenu, or on any other row.
export function menubarMoves(wiring: MenubarWiring): {
  readonly tops: () => HTMLElement[]
  readonly movesFor: (from: HTMLElement) => Moves
} {
  const enter = enterOf(wiring)
  const across = acrossOf(wiring, enter)
  const into =
    (edge: Edge): Move =>
    (from) =>
      void enter(from, edge)
  const onTop = topMovesOf(wiring, into, across)
  const onRow = rowMovesOf(across)
  const onSubmenuRow: Moves = {
    ...onRow,
    ['Enter']: into(0),
    [' ']: into(0),
    ['ArrowRight']: into(0)
  }
  return {
    tops: () => topsOf(wiring),
    movesFor: (from): Moves => {
      if (menuOf(from) === null) return onTop
      return from.hasAttribute('aria-haspopup') ? onSubmenuRow : onRow
    }
  }
}
