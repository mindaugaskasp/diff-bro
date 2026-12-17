import { describe, expect, it } from 'vitest'
import type { ListedShortcutGroup } from '../../../../src/Modules/Settings/Domain/Shortcut/matchingShortcutGroups'
import {
  type ShortcutFilter,
  useShortcutFilter
} from '../../../../src/Modules/Settings/Renderer/useShortcutFilter'

const GROUPS: readonly ListedShortcutGroup[] = [
  {
    id: 'file',
    labelKey: 'shortcuts.group.file',
    items: [
      { keys: 'Ctrl+S', labelKey: 'shortcuts.saveDiff', label: 'Save diff' },
      { keys: 'Ctrl+,', labelKey: 'shortcuts.settings', label: 'Settings' }
    ]
  }
]

interface Desk {
  readonly filter: ShortcutFilter
  readonly closes: () => number
}

function desk(): Desk {
  let closed = 0
  const filter = useShortcutFilter(
    () => GROUPS,
    () => {
      closed += 1
    }
  )
  return { filter, closes: () => closed }
}

const escape = (): KeyboardEvent => new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })

function isHeardAbove(pressed: KeyboardEvent, filter: ShortcutFilter): boolean {
  let isHeard = false
  const inner = document.createElement('div')
  const outer = document.createElement('div')
  outer.append(inner)
  outer.addEventListener('keydown', () => {
    isHeard = true
  })
  inner.addEventListener('keydown', filter.onEscape)
  inner.dispatchEvent(pressed)
  return isHeard
}

describe('useShortcutFilter', () => {
  it('shows every group until something is typed, then the rows that match', () => {
    const { filter } = desk()
    expect(filter.shown.value).toBe(GROUPS)
    filter.query.value = 'sett'
    expect(
      filter.shown.value.flatMap((group) => group.items.map((shortcut) => shortcut.label))
    ).toEqual(['Settings'])
  })

  it('empties a filter on Escape, keeping the dialog and the press', () => {
    const { filter, closes } = desk()
    filter.query.value = 'sett'
    expect(isHeardAbove(escape(), filter)).toBe(false)
    expect(filter.query.value).toBe('')
    expect(closes()).toBe(0)
  })

  it('closes on Escape once the filter is empty', () => {
    const { filter, closes } = desk()
    expect(isHeardAbove(escape(), filter)).toBe(false)
    expect(closes()).toBe(1)
  })
})
