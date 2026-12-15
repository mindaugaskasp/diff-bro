import { describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import type { Fold } from '../../../../src/Modules/QuickLook/Domain/foldHeader'
import type { QuickLookRow } from '../../../../src/Modules/QuickLook/Domain/QuickLookRow'
import { toolsDrill } from '../../../../src/Modules/QuickLook/Renderer/toolsDrill'

const ROWS: QuickLookRow[] = [
  { kind: 'snippet', id: 'recent' },
  { kind: 'library', id: '__library__' },
  { kind: 'snippet', id: 'folded', isFolded: true },
  { kind: 'tools', id: '__tools__' },
  { kind: 'command', id: 'json' }
]

function drillOver(place: number): ReturnType<typeof toolsDrill> & {
  readonly selected: ReturnType<typeof ref<number>>
  readonly isToolsOpen: ReturnType<typeof ref<boolean>>
  readonly isLibraryOpen: ReturnType<typeof ref<boolean>>
  readonly choose: ReturnType<typeof vi.fn>
} {
  const selected = ref(place)
  const isToolsOpen = ref(false)
  const isLibraryOpen = ref(false)
  const choose = vi.fn()
  const toggleFold = (fold: Fold): void => {
    const open = fold === 'tools' ? isToolsOpen : isLibraryOpen
    open.value = !open.value
  }
  const drill = toolsDrill({
    results: computed(() => ROWS),
    current: computed(() => ROWS[selected.value] ?? null),
    selected,
    isToolsOpen,
    isLibraryOpen,
    toggleFold,
    choose
  })
  return Object.assign(drill, { selected, isToolsOpen, isLibraryOpen, choose })
}

describe('the right arrow', () => {
  it('opens a shut fold and steps into it', () => {
    const library = drillOver(1)
    expect(library.hasExpanded()).toBe(true)
    expect([library.isLibraryOpen.value, library.selected.value]).toEqual([true, 2])
    const tools = drillOver(3)
    expect(tools.hasExpanded()).toBe(true)
    expect([tools.isToolsOpen.value, tools.isLibraryOpen.value, tools.selected.value]).toEqual([
      true,
      false,
      4
    ])
  })

  it('takes the key on an open fold without moving, and opens a tool', () => {
    const drill = drillOver(1)
    drill.isLibraryOpen.value = true
    expect([drill.hasExpanded(), drill.isLibraryOpen.value, drill.selected.value]).toEqual([
      true,
      true,
      1
    ])
    const tool = drillOver(4)
    expect(tool.hasExpanded()).toBe(true)
    expect(tool.choose.mock.calls).toEqual([[4]])
  })

  it('leaves a snippet, and no row, to the field', () => {
    expect([drillOver(0).hasExpanded(), drillOver(9).hasExpanded()]).toEqual([false, false])
  })
})

describe('the left arrow', () => {
  it('shuts the open fold the selection sits in', () => {
    const drill = drillOver(2)
    drill.isLibraryOpen.value = true
    drill.isToolsOpen.value = true
    expect(drill.hasCollapsed()).toBe(true)
    expect([drill.isLibraryOpen.value, drill.isToolsOpen.value]).toEqual([false, true])
    const tool = drillOver(4)
    tool.isToolsOpen.value = true
    expect([tool.hasCollapsed(), tool.isToolsOpen.value]).toEqual([true, false])
  })

  it('leaves the key to the field above every fold, or in a fold that is shut', () => {
    const above = drillOver(0)
    above.isLibraryOpen.value = true
    expect([above.hasCollapsed(), above.isLibraryOpen.value]).toEqual([false, true])
    expect(drillOver(2).hasCollapsed()).toBe(false)
  })
})
