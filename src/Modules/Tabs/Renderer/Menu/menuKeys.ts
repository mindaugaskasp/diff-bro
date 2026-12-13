import { nextEnabledIndex } from '../../Domain/Menu/nextEnabledIndex'
import type { TabMenuItem } from '../../Domain/Menu/tabMenuItems'

// Where each key that walks the menu puts the cursor.
export const MENU_KEYS: Readonly<
  Record<string, (rows: readonly TabMenuItem[], cursor: number) => number>
> = {
  ['ArrowDown']: (rows, cursor) => nextEnabledIndex(rows, cursor, 1),
  ['ArrowUp']: (rows, cursor) => nextEnabledIndex(rows, cursor, -1),
  ['Home']: (rows) => nextEnabledIndex(rows, -1, 1),
  ['End']: (rows) => nextEnabledIndex(rows, 0, -1)
}
