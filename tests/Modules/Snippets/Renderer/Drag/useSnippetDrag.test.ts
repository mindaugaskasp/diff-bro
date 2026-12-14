import { describe, expect, it } from 'vitest'
import { useSnippetDrag } from '../../../../../src/Modules/Snippets/Renderer/Drag/useSnippetDrag'

interface Transfer {
  readonly types: string[]
  readonly ['getData']: (flavour: string) => string
  readonly ['setData']: (flavour: string, text: string) => void
  effectAllowed: string
}

function emptyTransfer(): Transfer {
  const carried = new Map<string, string>()
  const transfer: Transfer = {
    types: [],
    ['getData']: (flavour) => carried.get(flavour) ?? '',
    ['setData']: (flavour, text): void => {
      carried.set(flavour, text)
      transfer.types.push(flavour)
    },
    effectAllowed: 'none'
  }
  return transfer
}

describe('dragging a snippet row', () => {
  it('carries its id to the pane', () => {
    const drag = useSnippetDrag()
    const transfer = emptyTransfer()
    drag.startDrag({ ['dataTransfer']: transfer }, { id: 'snippet-1' })
    expect(drag.snippetIdsIn(transfer)).toEqual(['snippet-1'])
  })

  it('carries nothing the pane takes from a row a file kept without an id', () => {
    const drag = useSnippetDrag()
    const transfer = emptyTransfer()
    drag.startDrag({ ['dataTransfer']: transfer }, {})
    expect(transfer.effectAllowed).toBe('copyMove')
    expect(drag.isSnippetDrag(transfer)).toBe(false)
  })
})
