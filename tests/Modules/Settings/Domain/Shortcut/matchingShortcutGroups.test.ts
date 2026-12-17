import { describe, expect, it } from 'vitest'
import {
  type ListedShortcutGroup,
  matchingShortcutGroups
} from '../../../../../src/Modules/Settings/Domain/Shortcut/matchingShortcutGroups'

const GROUPS: readonly ListedShortcutGroup[] = [
  {
    id: 'file',
    labelKey: 'shortcuts.group.file',
    items: [
      { keys: 'Ctrl+S', labelKey: 'shortcuts.saveDiff', label: 'Save diff' },
      { keys: 'Ctrl+,', labelKey: 'shortcuts.settings', label: 'Settings' }
    ]
  },
  {
    id: 'edit',
    labelKey: 'shortcuts.group.edit',
    items: [
      { keys: 'Ctrl+Shift+S', labelKey: 'shortcuts.swapSides', label: 'Swap sides' },
      { keys: 'F7', labelKey: 'shortcuts.nextChange', label: 'Next change' }
    ]
  }
]

const shown = (query: string): string[] =>
  matchingShortcutGroups(GROUPS, query).map(
    (group) => `${group.id}: ${group.items.map((shortcut) => shortcut.label).join(', ')}`
  )

describe('matchingShortcutGroups', () => {
  it('hands every group back untouched for an empty or blank query', () => {
    expect(matchingShortcutGroups(GROUPS, '')).toBe(GROUPS)
    expect(matchingShortcutGroups(GROUPS, '   ')).toBe(GROUPS)
  })

  it('keeps the rows whose label holds the query, whatever its case', () => {
    expect(shown('SWAP')).toEqual(['edit: Swap sides'])
    expect(shown('s')).toEqual(['file: Save diff, Settings', 'edit: Swap sides'])
  })

  it('keeps the rows whose keys hold the query, whatever its case', () => {
    expect(shown('f7')).toEqual(['edit: Next change'])
    expect(shown('shift+')).toEqual(['edit: Swap sides'])
  })

  it('ignores the space around a query', () => {
    expect(shown('  settings ')).toEqual(['file: Settings'])
  })

  it('drops a group left with no row, and every group when nothing matches', () => {
    expect(shown('change')).toEqual(['edit: Next change'])
    expect(matchingShortcutGroups(GROUPS, 'zzz')).toEqual([])
  })

  it('never matches on a key of the catalogue', () => {
    expect(matchingShortcutGroups(GROUPS, 'shortcuts.')).toEqual([])
  })
})
