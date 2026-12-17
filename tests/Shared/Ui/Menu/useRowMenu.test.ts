import { describe, expect, it } from 'vitest'
import type { RowMenuEntry } from '../../../../src/Shared/Ui/Menu/RowMenuEntry'
import { useRowMenu } from '../../../../src/Shared/Ui/Menu/useRowMenu'

const act = (action: string, isDisabled = false): RowMenuEntry => ({
  kind: 'action',
  action,
  label: action,
  icon: 'copy',
  isDisabled
})

const SWATCHES: RowMenuEntry = {
  kind: 'swatches',
  action: 'color',
  label: 'Colour',
  choices: [
    { id: 'rose', label: 'Rose', hex: '#e9687e', isChecked: false },
    { id: 'none', label: 'No colour', hex: null, isChecked: true }
  ]
}

const ENTRIES: readonly RowMenuEntry[] = [
  act('copy'),
  act('share', true),
  { kind: 'separator' },
  SWATCHES,
  { kind: 'separator' },
  act('delete')
]

interface Opened {
  readonly picked: string[]
  readonly closes: () => number
  readonly cursor: () => number
  readonly starts: () => number[]
  readonly point: (index: number) => void
  readonly isKeyTaken: (key: string) => boolean
}

function openMenu(entries: readonly RowMenuEntry[] = ENTRIES): Opened {
  const picked: string[] = []
  let closed = 0
  const menu = useRowMenu({
    entries: () => entries,
    onPick: (action) => void picked.push(action),
    onClose: () => {
      closed += 1
    }
  })
  return {
    picked,
    closes: () => closed,
    cursor: () => menu.cursor.value,
    starts: () => menu.placed.value.map((placed) => placed.start),
    point: menu.point,
    isKeyTaken: (key): boolean => {
      let isTaken = false
      menu.onKeydown({
        key,
        preventDefault: () => {
          isTaken = true
        },
        stopPropagation: () => undefined
      })
      return isTaken
    }
  }
}

const press = (menu: Opened, ...keys: string[]): void => {
  for (const key of keys) menu.isKeyTaken(key)
}

describe('a row menu’s targets', () => {
  it('counts an action as one target, a swatch each, and a rule as none', () => {
    expect(openMenu().starts()).toEqual([0, 1, 2, 2, 4, 4])
  })

  it('opens on the first line that can be taken', () => {
    expect(openMenu().cursor()).toBe(0)
    expect(openMenu([act('share', true), act('copy')]).cursor()).toBe(1)
  })
})

describe('a row menu’s keyboard', () => {
  it('steps over a line that is off, through the swatches, and wraps', () => {
    const menu = openMenu()
    press(menu, 'ArrowDown')
    expect(menu.cursor()).toBe(2)
    press(menu, 'ArrowRight', 'ArrowDown')
    expect(menu.cursor()).toBe(4)
    press(menu, 'ArrowDown')
    expect(menu.cursor()).toBe(0)
    press(menu, 'ArrowUp')
    expect(menu.cursor()).toBe(4)
    press(menu, 'ArrowLeft', 'ArrowUp', 'ArrowUp')
    expect(menu.cursor()).toBe(0)
  })

  it('jumps with Home and End', () => {
    const menu = openMenu()
    press(menu, 'End')
    expect(menu.cursor()).toBe(4)
    press(menu, 'Home')
    expect(menu.cursor()).toBe(0)
  })

  it('takes the line under the cursor on Enter or Space', () => {
    const menu = openMenu()
    press(menu, 'Enter', 'ArrowDown', ' ', 'End', 'Enter')
    expect(menu.picked).toEqual(['copy', 'color:rose', 'delete'])
  })

  it('follows the pointer, and never takes a line that is off', () => {
    const menu = openMenu()
    menu.point(3)
    press(menu, 'Enter')
    menu.point(1)
    press(menu, 'Enter')
    expect(menu.picked).toEqual(['color:none'])
  })

  it('closes on Escape', () => {
    const menu = openMenu()
    press(menu, 'Escape')
    expect(menu.closes()).toBe(1)
  })

  it('keeps the keys it acts on from what is behind it, and leaves the rest', () => {
    const menu = openMenu()
    expect(menu.isKeyTaken('Escape')).toBe(true)
    expect(menu.isKeyTaken('ArrowDown')).toBe(true)
    expect(menu.isKeyTaken('a')).toBe(false)
    expect(menu.isKeyTaken('Tab')).toBe(false)
  })

  it('stays put when no line can be taken', () => {
    const menu = openMenu([act('share', true)])
    press(menu, 'ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter')
    expect(menu.cursor()).toBe(0)
    expect(menu.picked).toEqual([])
  })

  it('does nothing on Enter with no lines at all', () => {
    const menu = openMenu([])
    press(menu, 'Enter')
    expect(menu.picked).toEqual([])
  })
})
