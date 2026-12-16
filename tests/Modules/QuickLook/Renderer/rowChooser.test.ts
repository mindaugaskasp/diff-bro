import { describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import type { QuickLookRow } from '../../../../src/Modules/QuickLook/Domain/QuickLookRow'
import type { ConvertTool } from '../../../../src/Modules/QuickLook/Renderer/ConvertTool'
import { rowChooser } from '../../../../src/Modules/QuickLook/Renderer/rowChooser'

const ROWS: QuickLookRow[] = [
  { kind: 'library', id: '__library__' },
  { kind: 'tools', id: '__tools__' },
  { kind: 'create', id: '__create__' },
  {
    kind: 'command',
    id: 'json',
    name: 'JSON',
    panel: 'json',
    groupKey: 'toolGroups.format'
  },
  { kind: 'snippet', id: 'notes', lang: 'sql' },
  { kind: 'snippet', id: 'flow', lang: 'mermaid' }
]

function chooserOver(canEdit: boolean): {
  readonly choose: (row: number) => void
  readonly toggleFold: ReturnType<typeof vi.fn>
  readonly startCompose: ReturnType<typeof vi.fn>
  readonly editCurrent: ReturnType<typeof vi.fn>
  readonly openInMain: ReturnType<typeof vi.fn>
  readonly convertTool: ReturnType<typeof ref<ConvertTool | null>>
  readonly lastTool: ReturnType<typeof ref<ConvertTool | null>>
} {
  const calls = {
    toggleFold: vi.fn(),
    startCompose: vi.fn(),
    editCurrent: vi.fn(async () => Promise.resolve()),
    openInMain: vi.fn()
  }
  const convertTool = ref<ConvertTool | null>(null)
  const lastTool = ref<ConvertTool | null>(null)
  const choose = rowChooser({
    ...calls,
    results: computed(() => ROWS),
    convertTool,
    lastTool,
    canEdit: computed(() => canEdit)
  })
  return { ...calls, choose, convertTool, lastTool }
}

describe('choosing a header', () => {
  it('folds its own group', () => {
    const chooser = chooserOver(false)
    chooser.choose(0)
    chooser.choose(1)
    expect(chooser.toggleFold.mock.calls).toEqual([['library'], ['tools']])
  })
})

describe('choosing any other row', () => {
  it('writes a new snippet from the last row, and opens a tool with its group', () => {
    const chooser = chooserOver(false)
    chooser.choose(2)
    chooser.choose(3)
    const json = { id: 'json', name: 'JSON', panel: 'json', groupKey: 'toolGroups.format' }
    expect([chooser.startCompose.mock.calls.length, chooser.convertTool.value]).toEqual([1, json])
    expect(chooser.lastTool.value).toEqual(json)
  })

  it('edits a snippet the launcher can show, sends one it cannot, and does nothing past the end', () => {
    const editable = chooserOver(true)
    editable.choose(4)
    expect([editable.editCurrent.mock.calls.length, editable.openInMain.mock.calls]).toEqual([
      1,
      []
    ])
    const shown = chooserOver(false)
    shown.choose(5)
    shown.choose(9)
    expect(shown.openInMain.mock.calls).toEqual([[ROWS[5]]])
  })
})
