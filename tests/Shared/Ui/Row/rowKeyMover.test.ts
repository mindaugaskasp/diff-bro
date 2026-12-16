import { describe, expect, it } from 'vitest'
import { useRowReorder } from '../../../../src/Shared/Ui/Row/useRowReorder'

const keyDown = (key: string, isAlt = true): KeyboardEvent =>
  new KeyboardEvent('keydown', { key, altKey: isAlt, cancelable: true })

function reorderer(): {
  moves: [string, number, number][]
  onRowKey: ReturnType<typeof useRowReorder>['onRowKey']
} {
  const moves: [string, number, number][] = []
  const { onRowKey } = useRowReorder({
    commit: (...moved) => {
      moves.push(moved)
    }
  })
  return { moves, onRowKey }
}

describe('a row moved from the keyboard', () => {
  it('goes up one place on Alt+Up and down one on Alt+Down', () => {
    const { moves, onRowKey } = reorderer()
    const raised = keyDown('ArrowUp')
    onRowKey(raised, { group: 'listed|', index: 2 })
    onRowKey(keyDown('ArrowDown'), { group: 'listed|', index: 2 })
    expect(moves).toEqual([
      ['listed|', 2, 1],
      ['listed|', 2, 4]
    ])
    expect(raised.defaultPrevented).toBe(true)
  })

  it('stays where it is on a plain arrow, at the top on Alt+Up, and outside a list', () => {
    const { moves, onRowKey } = reorderer()
    const plain = keyDown('ArrowUp', false)
    onRowKey(plain, { group: 'listed|', index: 2 })
    onRowKey(keyDown('ArrowUp'), { group: 'listed|', index: 0 })
    onRowKey(keyDown('ArrowDown'), { group: 'listed|', index: -1 })
    onRowKey(keyDown('Enter'), { group: 'listed|', index: 1 })
    expect(moves).toEqual([])
    expect(plain.defaultPrevented).toBe(false)
  })
})
