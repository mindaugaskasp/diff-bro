import { clampMenu } from '../../../../Shared/Ui/Menu/clampMenu'
import type { TabMenuItem } from '../../Domain/Menu/tabMenuItems'

// As the menu's own styles have them, so that the first paint is placed
// already and not measured once it shows.
const MENU_WIDTH = 232
const ROW_HEIGHT = 26
const RULE_HEIGHT = 11
const PADDING = 10

const menuHeight = (rows: readonly TabMenuItem[]): number =>
  rows.reduce(
    (height, row) => height + (row.isSeparator === true ? RULE_HEIGHT : ROW_HEIGHT),
    PADDING
  )

// Where the menu opens: at the point asked, pulled back inside the window.
export function menuPlace(
  rows: readonly TabMenuItem[],
  point: { readonly x: number; readonly y: number }
): { x: number; y: number } {
  return clampMenu({
    ...point,
    menu: { w: MENU_WIDTH, h: menuHeight(rows) },
    view: { w: window.innerWidth, h: window.innerHeight }
  })
}
