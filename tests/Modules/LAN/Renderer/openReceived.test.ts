import { describe, expect, it } from 'vitest'
import { openReceived } from '../../../../src/Modules/LAN/Renderer/openReceived'
import { type FakeDesk, newDesk } from './lanStoreFake'

type Desk = Parameters<typeof openReceived>[0]

function deskOver(desk: FakeDesk): Desk {
  return {
    showNotice: (): void => undefined,
    openSnippetDraft: (draft, title): string | null => {
      desk.snippets.push([{ ...draft }, title])
      return desk.tabId
    },
    openComparison: (opening): string | null => {
      desk.comparisons.push({ ...opening })
      return desk.tabId
    }
  }
}

describe('openReceived', () => {
  it('opens a comparison with no name, no snapshot and no sender as a blank one', () => {
    const desk = newDesk()
    expect(openReceived(deskOver(desk), { kind: 'diff', name: 7, snapshot: 'nope' }, '')).toBe(
      'tab-1'
    )
    expect(desk.comparisons).toEqual([{ snapshot: {}, title: '', suggestedTags: [] }])
  })

  it('opens a snippet that carries no body as an empty draft', () => {
    const desk = newDesk()
    openReceived(deskOver(desk), { kind: 'snippet', name: 'Note', snippet: null }, 'Ana')
    expect(desk.snippets).toEqual([
      [{ name: 'Note', content: '', language: 'auto', tags: ['lan/ana'] }, 'Note']
    ])
  })
})
