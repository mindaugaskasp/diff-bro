import { describe, expect, it } from 'vitest'
import type { SnippetEntry } from '../../../../../src/Modules/Snippets/Domain/Library/SnippetEntry'
import { snippetMenuEntries } from '../../../../../src/Modules/Snippets/Renderer/Row/snippetMenuEntries'
import type { RowMenuEntry } from '../../../../../src/Shared/Ui/Menu/RowMenuEntry'

const snippet = (changes: Partial<SnippetEntry> = {}): SnippetEntry => ({
  id: 's1',
  name: 'Greeting',
  secret: false,
  tags: [],
  history: [],
  ...changes
})

const entriesOf = (changes: Partial<SnippetEntry> = {}, isShareOffered = false): RowMenuEntry[] =>
  snippetMenuEntries(snippet(changes), { isShareOffered })

const wordOf = (entry: RowMenuEntry): string => (entry.kind === 'separator' ? '—' : entry.label)
const words = (entries: readonly RowMenuEntry[]): string[] => entries.map(wordOf)

function lineOf(entries: readonly RowMenuEntry[], action: string): RowMenuEntry | undefined {
  return entries.find((entry) => entry.kind !== 'separator' && entry.action === action)
}

function checkedSwatches(entries: readonly RowMenuEntry[]): string[] {
  return entries.flatMap((entry) =>
    entry.kind === 'swatches'
      ? entry.choices.filter((choice) => choice.isChecked).map((choice) => choice.id)
      : []
  )
}

describe('a snippet row’s menu', () => {
  it('lists what the row does, what marks it, then Delete apart', () => {
    expect(words(entriesOf())).toEqual([
      'Copy',
      'Favorite',
      'Export as File…',
      '—',
      'Colour',
      '—',
      'Secret',
      '—',
      'Delete…'
    ])
    expect(lineOf(entriesOf(), 'delete')).toMatchObject({ isDanger: true, icon: 'trash' })
  })

  it('offers Unfavorite on a favourite, and View Diagram on a diagram', () => {
    const entries = entriesOf({ favorite: true, language: 'mermaid' })
    expect(words(entries).slice(0, 3)).toEqual(['Copy', 'Unfavorite', 'View Diagram'])
    expect(lineOf(entries, 'favorite')).toMatchObject({ icon: 'star-filled' })
    expect(lineOf(entriesOf(), 'favorite')).toMatchObject({ icon: 'star' })
  })

  it('lists Share… only while there is someone to hand it to', () => {
    expect(words(entriesOf({}, true)).slice(0, 4)).toEqual([
      'Copy',
      'Favorite',
      'Share…',
      'Export as File…'
    ])
    expect(lineOf(entriesOf(), 'share')).toBeUndefined()
  })

  it('keeps a secret snippet from leaving, and still lets it be copied', () => {
    const entries = entriesOf({ secret: true }, true)
    expect(lineOf(entries, 'share')).toMatchObject({ isDisabled: true })
    expect(lineOf(entries, 'export')).toMatchObject({ isDisabled: true })
    expect(lineOf(entries, 'copy')).not.toHaveProperty('isDisabled')
    expect(lineOf(entries, 'secret')).toMatchObject({ isChecked: true })
    expect(lineOf(entriesOf(), 'secret')).toMatchObject({ isChecked: false })
    expect(lineOf(entriesOf(), 'export')).toMatchObject({ isDisabled: false })
  })

  it('offers six colours then None, with the row’s own checked', () => {
    const colours = lineOf(entriesOf({ color: 'teal' }), 'color')
    expect(colours).toMatchObject({
      choices: [
        { id: 'rose', hex: '#e9687e', label: 'Rose' },
        { id: 'amber' },
        { id: 'green' },
        { id: 'teal', isChecked: true },
        { id: 'blue' },
        { id: 'violet' },
        { id: 'none', hex: null, label: 'No colour', isChecked: false }
      ]
    })
    expect(checkedSwatches(entriesOf({ color: 'teal' }))).toEqual(['teal'])
    expect(checkedSwatches(entriesOf())).toEqual(['none'])
    expect(checkedSwatches(entriesOf({ color: 'puce' }))).toEqual(['none'])
  })
})
