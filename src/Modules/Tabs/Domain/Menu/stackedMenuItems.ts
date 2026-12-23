import type { TabMenuItem } from './TabMenuItem'

const STACKED_KEYS: Readonly<Record<string, string>> = {
  ['tabMenu.closeLeft']: 'tabMenu.closeAbove',
  ['tabMenu.closeRight']: 'tabMenu.closeBelow'
}

// The menu of a tab in a column: its neighbours are above and below it.
export function stackedMenuItems(rows: readonly TabMenuItem[]): TabMenuItem[] {
  return rows.map((row) => {
    const stackedKey = STACKED_KEYS[row.labelKey ?? '']
    return stackedKey === undefined ? row : { ...row, labelKey: stackedKey }
  })
}
