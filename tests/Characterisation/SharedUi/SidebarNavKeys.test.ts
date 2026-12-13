import { type Mock, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { type NavPress, useSidebarNavKeys } from './subject'

interface FakePress extends NavPress {
  preventDefault: Mock<() => void>
}

const key = (name: string): FakePress => ({ key: name, preventDefault: vi.fn() })

const setup = (
  current = 'home'
): { select: Mock<(id: string) => void>; onKeydown: (pressed: NavPress) => void } => {
  const select = vi.fn<(id: string) => void>()
  const onKeydown = useSidebarNavKeys(
    ref(['home', 'diffs', 'snippets', 'tools']),
    ref(current),
    select
  )
  return { select, onKeydown }
}

describe('useSidebarNavKeys', () => {
  // The segmented control runs left to right (#144).
  it('moves right and left across the segments', () => {
    const { select, onKeydown } = setup('diffs')
    onKeydown(key('ArrowRight'))
    onKeydown(key('ArrowLeft'))
    expect(select.mock.calls).toEqual([['snippets'], ['home']])
  })

  it('still moves with down and up', () => {
    const { select, onKeydown } = setup('diffs')
    onKeydown(key('ArrowDown'))
    onKeydown(key('ArrowUp'))
    expect(select.mock.calls).toEqual([['snippets'], ['home']])
  })

  it('wraps at either end', () => {
    const { select, onKeydown } = setup('tools')
    onKeydown(key('ArrowDown'))
    expect(select).toHaveBeenLastCalledWith('home')
  })

  it('wraps backwards from the first segment to the last', () => {
    const { select, onKeydown } = setup('home')
    onKeydown(key('ArrowLeft'))
    expect(select).toHaveBeenLastCalledWith('tools')
  })

  it('jumps to the first and last with Home and End', () => {
    const { select, onKeydown } = setup('snippets')
    onKeydown(key('Home'))
    onKeydown(key('End'))
    expect(select.mock.calls).toEqual([['home'], ['tools']])
  })

  it('keeps the arrow it acted on from scrolling the page', () => {
    const { onKeydown } = setup('home')
    const pressed = key('ArrowDown')
    onKeydown(pressed)
    expect(pressed.preventDefault).toHaveBeenCalled()
  })

  it('leaves every other key to the page', () => {
    const { select, onKeydown } = setup()
    const pressed = key('a')
    onKeydown(pressed)
    expect(select).not.toHaveBeenCalled()
    expect(pressed.preventDefault).not.toHaveBeenCalled()
  })
})
