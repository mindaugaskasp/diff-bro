import { describe, expect, it } from 'vitest'
import { stackedMenuItems } from '../../../../../src/Modules/Tabs/Domain/Menu/stackedMenuItems'

describe('stackedMenuItems', () => {
  it('says above and below where a strip says left and right', () => {
    const rows = stackedMenuItems([
      { action: 'close', labelKey: 'tabMenu.close', isEnabled: true },
      { action: 'close-left', labelKey: 'tabMenu.closeLeft', isEnabled: false },
      { action: 'close-right', labelKey: 'tabMenu.closeRight', isEnabled: true },
      { isSeparator: true }
    ])
    expect(rows.map((row) => row.labelKey)).toEqual([
      'tabMenu.close',
      'tabMenu.closeAbove',
      'tabMenu.closeBelow',
      undefined
    ])
    expect(rows[1]).toMatchObject({ action: 'close-left', isEnabled: false })
  })
})
