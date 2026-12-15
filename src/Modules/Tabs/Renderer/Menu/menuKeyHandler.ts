import { type ComputedRef, type Ref, nextTick } from 'vue'
import type { TabMenuItem } from '../../Domain/Menu/tabMenuItems'
import { MENU_KEYS } from './menuKeys'

export interface MenuKeyPress {
  readonly key: string
  preventDefault: () => void
}

export type MenuRun = (anchorId: string, action: string) => void

interface OpenMenu {
  readonly anchorId: Ref<string | null>
  readonly cursor: Ref<number>
  readonly items: ComputedRef<TabMenuItem[]>
  readonly isOpen: ComputedRef<boolean>
  close: () => void
}

// The menu is gone before the action runs: a close that draws the strip
// again cannot take down what is handling the key.
function choose(...[menu, run, pressed]: [OpenMenu, MenuRun, MenuKeyPress]): void {
  const row = menu.items.value[menu.cursor.value]
  const id = menu.anchorId.value
  if (row?.action === undefined || row.isEnabled !== true || id === null) return
  const { action } = row
  pressed.preventDefault()
  menu.close()
  void nextTick(() => {
    run(id, action)
  })
}

function walk(menu: OpenMenu, pressed: MenuKeyPress): void {
  const step = MENU_KEYS[pressed.key]
  if (pressed.key !== 'Escape' && !step) return
  pressed.preventDefault()
  if (step) Object.assign(menu.cursor, { value: step(menu.items.value, menu.cursor.value) })
  else menu.close()
}

// What the keys do in an open menu: the arrows, Home and End walk it,
// Enter and Space run the row under the cursor, Escape shuts it.
export function menuKeyHandler(menu: OpenMenu): (run: MenuRun) => (pressed: MenuKeyPress) => void {
  return (run) => (pressed) => {
    if (!menu.isOpen.value) return
    if (pressed.key === 'Enter' || pressed.key === ' ') choose(menu, run, pressed)
    else walk(menu, pressed)
  }
}
