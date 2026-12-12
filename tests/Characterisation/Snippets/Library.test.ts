import { describe, expect, it } from 'vitest'
import {
  DIFF_DRAG_TYPE,
  DRAG_TYPE,
  MAX_IMPORT_BYTES,
  MAX_SNIPPET_HISTORY,
  SAMPLE_DRAG_TYPE,
  SECRET_MASK,
  derivedFrom,
  docTitleKey,
  dragIdsFrom,
  historyWith,
  isSampleDrag,
  isSecret,
  libraryFrom,
  parseSnippetImport,
  previewText,
  promptVars,
  setRowDragPayload,
  setSampleDragPayload,
  snippetSource,
  validHistory,
  versionRows
} from './rulesSubject'

const PHP = '$appId = "ABCD";\n$apiToken = "EFGH";'
const box = (savedAt: number): { savedAt: number; iv: string; ['data']: string } => ({
  savedAt,
  iv: `iv${savedAt.toString()}`,
  ['data']: `data${savedAt.toString()}`
})
const entryWith = (history?: unknown): Record<string, unknown> => ({
  updatedAt: 99,
  iv: 'ivNew',
  ['data']: 'dataNew',
  ...(history === undefined ? {} : { history })
})

describe("what a snippet's text gives: its detected language", () => {
  it('is detected for a snippet that asked to be', () => {
    expect(derivedFrom({ language: 'auto' }, PHP).detected).toBe('php')
    expect(derivedFrom({}, PHP).detected).toBe('php')
  })

  it('replaces a stale verdict of an auto snippet', () => {
    expect(derivedFrom({ language: 'auto', detected: 'plaintext' }, PHP).detected).toBe('php')
  })

  it('is kept as recorded for a language chosen by hand, and filled in when none was recorded', () => {
    expect(derivedFrom({ language: 'markdown', detected: 'markdown' }, PHP).detected).toBe(
      'markdown'
    )
    expect(derivedFrom({ language: 'markdown' }, PHP).detected).toBe('php')
  })
})

describe("what a snippet's text gives: the blanks of a prompt", () => {
  it('are read out of a claude prompt and no other language', () => {
    expect(derivedFrom({ language: 'claude' }, 'Review {{file}} for {{concern}}').vars).toEqual([
      'file',
      'concern'
    ])
    expect(derivedFrom({ language: 'auto' }, 'const x = `{{a}}`').vars).toEqual([])
    expect(promptVars('javascript', '{{a}}')).toEqual([])
    expect(promptVars('claude', '{{a}}')).toEqual(['a'])
  })

  it('are kept as they are while the detected language has not moved', () => {
    const vars = ['kept']
    const entry = { language: 'claude', detected: 'claude', vars }
    expect(derivedFrom(entry, 'Review {{file}}').vars).toBe(vars)
    const settled = { language: 'auto', detected: 'markdown', vars: ['stale'] }
    expect(derivedFrom(settled, '# Notes\n\nSome prose.').vars).toEqual(['stale'])
  })

  it('are read again whenever the detected language moved, or none were recorded', () => {
    const stale = { language: 'auto', detected: 'plaintext', vars: ['stale'] }
    expect(derivedFrom(stale, '# Notes\n\nSome prose.').vars).toEqual([])
    const unread = { language: 'claude', detected: 'claude' }
    expect(derivedFrom(unread, 'Review {{file}}').vars).toEqual(['file'])
  })
})

describe('the library, as it is read from its file', () => {
  const kept = {
    id: 'a',
    name: 'Query',
    createdAt: 5,
    updatedAt: 9,
    secret: true,
    tags: ['ops'],
    iv: 'iv',
    ['data']: 'box',
    history: [box(1)]
  }

  const nameOf = (name: unknown): unknown =>
    libraryFrom({ tags: {}, entries: [{ ...kept, name }] }, 'Untitled').entries[0]?.['name']

  const entryOver = (over: object): Readonly<Record<string, unknown>> | undefined =>
    libraryFrom({ tags: {}, entries: [{ ...kept, ...over }] }, '').entries[0]

  const historyOf = (history: unknown): unknown =>
    libraryFrom({ tags: {}, entries: [{ ...kept, history }] }, '').entries[0]?.['history']

  it.each([
    [null],
    ['text'],
    [{ entries: [] }],
    [{ tags: {}, entries: 'none' }],
    [{ tags: {}, entries: [], categories: [] }]
  ])('reads %j as an empty library', (parsed) => {
    expect(libraryFrom(parsed, 'Untitled')).toEqual({ tags: {}, entries: [] })
  })

  it('keeps a well-formed entry and its registry as they are', () => {
    const registry = { ops: { color: '#e9687e', rank: 1 } }
    expect(libraryFrom({ tags: registry, entries: [kept] }, 'Untitled')).toEqual({
      tags: registry,
      entries: [kept]
    })
  })

  it('reads a registry that is not an object as empty', () => {
    expect(libraryFrom({ tags: 'ops', entries: [] }, 'Untitled').tags).toEqual({})
  })

  it('dates an entry that was never edited by when it was made', () => {
    const [entry] = libraryFrom({ tags: {}, entries: [{ ...kept, updatedAt: 'soon' }] }, '').entries
    expect(entry?.['updatedAt']).toBe(5)
  })

  it('names an entry by its name as text, or the fallback when it has none', () => {
    expect(nameOf('Query')).toBe('Query')
    expect(nameOf(7)).toBe('7')
    expect(nameOf(undefined)).toBe('Untitled')
    expect(nameOf(null)).toBe('Untitled')
  })

  it('masks only on a real true, and keeps only tags that are text', () => {
    expect(entryOver({ secret: 'yes' })?.['secret']).toBe(false)
    expect(entryOver({ secret: undefined })?.['secret']).toBe(false)
    expect(entryOver({ tags: ['ops', 7, null, 'sql'] })?.['tags']).toEqual(['ops', 'sql'])
    expect(entryOver({ tags: 'ops' })?.['tags']).toEqual([])
  })

  it('keeps only the well-formed versions of a history, and none of one that is no list', () => {
    expect(historyOf([box(1), { iv: 'a' }, box(2)])).toEqual([box(1), box(2)])
    expect(historyOf('none')).toEqual([])
  })

  it('reads an entry that is nothing as one with no name, tags or history', () => {
    const [entry] = libraryFrom({ tags: {}, entries: [null] }, 'Untitled').entries
    expect(entry).toMatchObject({ name: 'Untitled', secret: false, tags: [], history: [] })
  })
})

describe("the document's title", () => {
  it('names a new snippet, one being edited, and one being read', () => {
    expect(docTitleKey({ isNew: true, isEditing: true })).toBe(
      'snippetEditorDialog.newSnippetTitle'
    )
    expect(docTitleKey({ isNew: false, isEditing: true })).toBe('snippetEditorDialog.editSnippet')
    expect(docTitleKey({ isNew: false, isEditing: false })).toBe('snippetEditorDialog.snippet')
  })
})

describe("a snippet's history", () => {
  it("gains the entry's current box, stamped with when it was written", () => {
    expect(historyWith(entryWith([]))).toEqual([{ savedAt: 99, iv: 'ivNew', ['data']: 'dataNew' }])
    expect(historyWith(entryWith())).toHaveLength(1)
    expect(historyWith(entryWith([box(1)]))).toEqual([
      box(1),
      { savedAt: 99, iv: 'ivNew', ['data']: 'dataNew' }
    ])
  })

  it('holds twenty versions, dropping the oldest', () => {
    expect(MAX_SNIPPET_HISTORY).toBe(20)
    const full = Array.from({ length: MAX_SNIPPET_HISTORY }, (_unused, index) => box(index))
    const grown = historyWith(entryWith(full))
    expect(grown).toHaveLength(MAX_SNIPPET_HISTORY)
    expect(grown[0]?.savedAt).toBe(1)
    expect(grown.at(-1)?.savedAt).toBe(99)
  })

  it('is read from a file as only its well-formed versions, the newest twenty', () => {
    expect(validHistory([box(1), box(2)])).toEqual([box(1), box(2)])
    for (const bad of [undefined, null, 'x', 7, { 0: box(1) }])
      expect(validHistory(bad)).toEqual([])
    const mixed = [
      box(1),
      { savedAt: 'no', iv: 'a', ['data']: 'b' },
      { savedAt: 3, iv: 4, ['data']: 'b' },
      { savedAt: 3, iv: 'a', ['data']: 5 },
      { iv: 'a' },
      null,
      box(2)
    ]
    expect(validHistory(mixed)).toEqual([box(1), box(2)])
    const long = Array.from({ length: MAX_SNIPPET_HISTORY + 5 }, (_unused, index) => box(index))
    expect(validHistory(long)).toHaveLength(MAX_SNIPPET_HISTORY)
    expect(validHistory(long)[0]?.savedAt).toBe(5)
  })

  it('lists the current version first, then the history newest first, each by its index', () => {
    expect(versionRows(entryWith([box(1), box(2), box(3)]))).toEqual([
      { index: -1, at: 99 },
      { index: 2, at: 3 },
      { index: 1, at: 2 },
      { index: 0, at: 1 }
    ])
    expect(versionRows(entryWith())).toEqual([{ index: -1, at: 99 }])
    expect(versionRows(null)).toEqual([{ index: -1, at: 0 }])
  })
})

const draft = (name: string, content: string): object => ({
  name,
  content,
  language: 'auto',
  tags: ['imported']
})

describe('a file imported as snippets', () => {
  it('turns a VS Code snippets .json into one snippet for each entry with a body', () => {
    const json = JSON.stringify({
      'Log line': { prefix: 'log', body: ['console.log($1)', 'x'], scope: 'javascript' },
      Greeting: { prefix: 'hi', body: 'hello' },
      Count: { body: 7 },
      Empty: { prefix: 'p' },
      Loose: 'text',
      Nothing: null
    })
    expect(parseSnippetImport(json, 'js.code-snippets.JSON')).toEqual({
      snippets: [
        draft('Log line', 'console.log($1)\nx'),
        draft('Greeting', 'hello'),
        draft('Count', '7')
      ]
    })
  })

  it('trims an entry’s name, cuts it at two hundred characters, and names a blank one', () => {
    const json = JSON.stringify({ [`  ${'n'.repeat(250)} `]: { body: 'x' }, ' ': { body: 'y' } })
    const parsed = parseSnippetImport(json, 'a.json')
    expect(parsed).toEqual({
      snippets: [draft('n'.repeat(200), 'x'), draft('Imported snippet', 'y')]
    })
  })

  it('imports any other file whole, as one snippet named after the file', () => {
    expect(parseSnippetImport('some text\nhere', '/tmp/notes.txt')).toEqual({
      snippets: [draft('notes', 'some text\nhere')]
    })
    expect(parseSnippetImport('x', 'C:\\work\\plan.final.md')).toEqual({
      snippets: [draft('plan.final', 'x')]
    })
    expect(parseSnippetImport('x')).toEqual({ snippets: [draft('Imported snippet', 'x')] })
  })

  it.each([['[1,2,3]'], ['{}'], ['{"a":{"prefix":"p"}}'], ['not json'], ['null']])(
    'imports a .json holding %s whole: it is not VS Code snippets',
    (text) => {
      expect(parseSnippetImport(text, 'notes.json')).toEqual({ snippets: [draft('notes', text)] })
    }
  )

  it('reads a snippets-shaped file as text unless its name ends in .json', () => {
    const json = JSON.stringify({ Greeting: { body: 'hello' } })
    expect(parseSnippetImport(json, 'notes.txt')).toEqual({ snippets: [draft('notes', json)] })
  })

  it('refuses what is not text or is over a million characters, and reads blank as nothing', () => {
    expect(MAX_IMPORT_BYTES).toBe(1_000_000)
    expect(parseSnippetImport(null)).toEqual({ refusal: 'bad-input' })
    expect(parseSnippetImport('x'.repeat(MAX_IMPORT_BYTES + 1), 'a.txt')).toEqual({
      refusal: 'too-large'
    })
    expect(parseSnippetImport('x'.repeat(MAX_IMPORT_BYTES), 'a.txt')).toMatchObject({
      snippets: [{ name: 'a' }]
    })
    expect(parseSnippetImport('   ', 'a.txt')).toEqual({ snippets: [] })
  })
})

describe('a secret snippet', () => {
  it('is one flagged with a real true, and nothing else', () => {
    expect(isSecret({ secret: true })).toBe(true)
    expect(isSecret({ secret: false })).toBe(false)
    expect(isSecret({ secret: 'yes' })).toBe(false)
    expect(isSecret({ secret: 1 })).toBe(false)
    expect(isSecret({})).toBe(false)
    expect(isSecret(undefined)).toBe(false)
  })

  it('previews as a mask of one width, whatever it holds', () => {
    expect(SECRET_MASK).toBe('************')
    expect(previewText({ secret: true }, 'sk-live-abcdef')).toBe(SECRET_MASK)
    expect(previewText({ secret: true }, 'x'.repeat(4096))).toBe(SECRET_MASK)
    expect(previewText({ secret: true })).toBe(SECRET_MASK)
  })

  it('leaves any other snippet’s preview as it was given', () => {
    expect(previewText({ secret: false }, 'const a = 1')).toBe('const a = 1')
    expect(previewText({}, '')).toBe('')
    expect(previewText({}, undefined)).toBe('')
  })
})

const sideEntry = (over: object = {}): object => ({
  id: 'e1',
  name: 'Deploy config',
  secret: false,
  ...over
})

describe('a snippet as a side of a comparison', () => {
  it('is a side with no path, named and bound to the snippet', () => {
    expect(snippetSource(sideEntry(), '{"a":1}')).toEqual({
      path: null,
      name: 'Deploy config',
      content: '{"a":1}',
      snippetId: 'e1'
    })
    expect(snippetSource(sideEntry({ name: '  Padded ' }), '')).toMatchObject({
      name: 'Padded',
      content: ''
    })
  })

  it('is never made of a secret snippet, a missing one, or content that is not text', () => {
    expect(snippetSource(sideEntry({ secret: true }), 'sk-live-DEADBEEF')).toBeNull()
    expect(snippetSource(null, 'x')).toBeNull()
    expect(snippetSource(sideEntry(), null)).toBeNull()
    expect(snippetSource(sideEntry(), undefined)).toBeNull()
  })

  it('falls back to an Untitled name for one with no name', () => {
    expect(snippetSource(sideEntry({ name: '' }), 'x')?.name).toMatch(/^Untitled \d{4}-\d\d-\d\d /u)
    expect(snippetSource(sideEntry({ name: undefined }), 'x')?.name).toMatch(/^Untitled /u)
    expect(snippetSource(sideEntry({ name: '   ' }), 'x')?.name).toMatch(/^Untitled /u)
  })
})

const transfer = (text: string, types: string[] = [DRAG_TYPE]): object => ({
  types,
  ['getData']: (flavour: string): string => (types.includes(flavour) ? text : '')
})

const written = (): {
  kept: Map<string, string>
  effectAllowed: string
  ['setData']: unknown
} => {
  const kept = new Map<string, string>()
  return {
    kept,
    effectAllowed: '',
    ['setData']: (flavour: string, text: string): void => void kept.set(flavour, text)
  }
}

describe('what a drag carries', () => {
  it('names its three flavours apart', () => {
    expect([DRAG_TYPE, DIFF_DRAG_TYPE, SAMPLE_DRAG_TYPE]).toEqual([
      'application/x-diffbro-snippet',
      'application/x-diffbro-diff',
      'application/x-diffbro-sample'
    ])
  })

  it('is read as the ids it carried, and nothing when the drag is not of the flavour asked', () => {
    expect(dragIdsFrom(transfer(JSON.stringify(['a', 'b'])))).toEqual(['a', 'b'])
    expect(dragIdsFrom(transfer('["a"]', ['Files']))).toEqual([])
    expect(dragIdsFrom(null)).toEqual([])
    expect(dragIdsFrom(undefined)).toEqual([])
    const diff = transfer(JSON.stringify(['d1']), [DIFF_DRAG_TYPE])
    expect(dragIdsFrom(diff, DIFF_DRAG_TYPE)).toEqual(['d1'])
    expect(dragIdsFrom(diff)).toEqual([])
    expect(dragIdsFrom(transfer('["s1"]'), DIFF_DRAG_TYPE)).toEqual([])
  })

  it('survives a payload that is not the shape it claims', () => {
    for (const text of ['not json', '{"id":"a"}', '[1,2,{}]', '', '[""]']) {
      expect(dragIdsFrom(transfer(text))).toEqual([])
    }
    expect(dragIdsFrom(transfer('["a",1,"b"]'))).toEqual(['a', 'b'])
  })

  it('takes at most two ids, each of at most two hundred characters', () => {
    expect(dragIdsFrom(transfer(JSON.stringify(['a', 'b', 'c', 'd'])))).toEqual(['a', 'b'])
    expect(dragIdsFrom(transfer(JSON.stringify(['x'.repeat(201)])))).toEqual([])
    expect(dragIdsFrom(transfer(JSON.stringify(['x'.repeat(200)])))).toEqual(['x'.repeat(200)])
    const many = transfer(JSON.stringify(['a', 'b', 'c']), [DIFF_DRAG_TYPE])
    expect(dragIdsFrom(many, DIFF_DRAG_TYPE)).toHaveLength(2)
  })

  it("puts a row's ids under the flavour given, and allows both the compare and the reorder", () => {
    const row = written()
    setRowDragPayload(row, DIFF_DRAG_TYPE, ['diff-1'])
    expect([...row.kept]).toEqual([[DIFF_DRAG_TYPE, '["diff-1"]']])
    expect(row.effectAllowed).toBe('copyMove')
    expect(() => {
      setRowDragPayload(null, DRAG_TYPE, ['x'])
    }).not.toThrow()
  })

  it('gives a sample chip only its own flavour, to be copied, and knows it by that alone', () => {
    const chip = written()
    setSampleDragPayload(chip)
    expect([...chip.kept.keys()]).toEqual([SAMPLE_DRAG_TYPE])
    expect(chip.effectAllowed).toBe('copy')
    expect(isSampleDrag({ types: [SAMPLE_DRAG_TYPE] })).toBe(true)
    expect(isSampleDrag({ types: ['Files'] })).toBe(false)
    expect(isSampleDrag(null)).toBe(false)
  })
})
