import { describe, expect, it } from 'vitest'
import { diffWorkbooks } from '../Spreadsheet/subject'
import { type ComparisonStore, type Side, type World, fileAt, openComparison } from './storeSubject'

const BIG: Side = {
  path: '/big/app.log',
  name: 'app.log',
  kind: 'streamed',
  size: 60 * 1024 * 1024
}
const BOOK: Side = { path: '/tmp/b.xlsx', name: 'b.xlsx', kind: 'spreadsheet', sheets: [] }
const PATCH = '--- a.txt\n+++ b.txt\n@@ -1,2 +1,2 @@\n one\n-two\n+2\n'

function loadedPair(left: Side, right: Side): ReturnType<typeof openComparison> {
  const opened = openComparison()
  opened.store.receive('left', left)
  opened.store.receive('right', right)
  return opened
}

const textPair = (): ReturnType<typeof openComparison> =>
  loadedPair(fileAt('a.txt', 'one\ntwo\n'), fileAt('b.txt', 'one\n2\n'))

const lines = (count: number): string =>
  Array.from({ length: count }, (_unused, line) => `l${line.toString()}`).join('\n')

type Opened = ReturnType<typeof openComparison>

const copyRefusal = async (opened: Opened): Promise<unknown[]> => {
  await opened.store.copyDiff()
  await opened.store.copyDiffAsFile()
  return [opened.store.notice, opened.world.copied, opened.world.copiedFiles]
}

const exportRefusal = async (opened: Opened): Promise<unknown[]> => {
  await opened.store.exportDiff()
  return [opened.store.notice, opened.world.exports]
}

const importNotice = async (importAnswer: World['importAnswer']): Promise<string | null> => {
  const { store } = openComparison({ importAnswer })
  await store.importSnippets()
  return store.notice
}

const LIBRARY = [
  { id: 's1', name: 'Deploy config', content: '{"a":1}' },
  { id: 's2', name: '  ', content: 'second' },
  { id: 's3', name: 'Token', content: 'hidden', isSecret: true }
]

const storeAfterDrop = async (ids: string[], side?: string): Promise<ComparisonStore> => {
  const { store } = openComparison({ snippets: LIBRARY })
  await store.dropSnippets(ids, side)
  return store
}

describe('copying the diff', () => {
  it('puts the patch git applies on the clipboard, under the two names', async () => {
    const { store, world } = textPair()
    await store.copyDiff()
    expect([world.copied, store.notice]).toEqual([[PATCH], 'Unified diff copied to clipboard.'])
  })

  it('says why there is nothing to copy', async () => {
    expect(await copyRefusal(openComparison())).toEqual([
      'Load two files (or compare pasted text) before copying.',
      [],
      []
    ])
    expect(await copyRefusal(loadedPair(fileAt('a.txt'), BIG))).toEqual([
      'Too large to copy as a patch — that needs both files in full.',
      [],
      []
    ])
    expect(await copyRefusal(loadedPair(BOOK, BOOK))).toEqual([
      'Copy as file is only available for text comparisons.',
      [],
      []
    ])
    expect(
      await copyRefusal(loadedPair(fileAt('a.txt', lines(4001)), fileAt('b.txt', 'x')))
    ).toEqual(['This diff is too large to copy.', [], []])
    expect(
      await copyRefusal(loadedPair(fileAt('a.txt', 'same\n'), fileAt('b.txt', 'same')))
    ).toEqual(['The two sides are identical — nothing to copy.', [], []])
  })

  it('says so when the clipboard cannot be written', async () => {
    const { store, world } = textPair()
    world.isClipboardWorking = false
    await store.copyDiff()
    expect(store.notice).toBe('Could not copy the diff.')
    await store.copyDiffAsFile()
    expect(store.notice).toBe('Could not copy that as a file.')
  })

  it('puts the same patch on the clipboard as a file named after the left side', async () => {
    const { store, world } = textPair()
    await store.copyDiffAsFile()
    expect(world.copiedFiles).toEqual([{ name: 'a.patch', content: PATCH }])
    expect(store.notice).toBe('a.patch copied as a file — paste it where you need it.')
  })
})

describe('copying one side', () => {
  it('copies its text as it is, and names it', async () => {
    const { store, world } = textPair()
    await store.copySide('left')
    expect([world.copied, store.notice]).toEqual([['one\ntwo\n'], 'Copied a.txt'])
    await store.copySide('right')
    expect([world.copied.at(-1), store.notice]).toEqual(['one\n2\n', 'Copied b.txt'])
  })

  it('copies what was typed while pasting', async () => {
    const { store, world } = openComparison()
    store.mode = 'paste'
    store.pasteLeft = 'typed'
    store.pasteRightFile = { name: 'p.txt', content: 'from a file', path: null }
    await store.copySide('left')
    await store.copySide('right')
    expect(world.copied).toEqual(['typed', 'from a file'])
    expect(store.notice).toBe('Copied p.txt')
  })

  it('does nothing for a side with no text, and still copies the text side beside it', async () => {
    const { store, world } = loadedPair(fileAt('a.txt', 'A'), BOOK)
    store.showNotice('kept')
    await store.copySide('right')
    expect([world.copied, store.notice]).toEqual([[], 'kept'])
    await store.copySide('left')
    expect(world.copied).toEqual(['A'])
    const empty = openComparison()
    await empty.store.copySide('left')
    expect([empty.world.copied, empty.store.notice]).toEqual([[], null])
  })

  it('says so when the clipboard cannot be written', async () => {
    const { store, world } = textPair()
    world.isClipboardWorking = false
    await store.copySide('left')
    expect(store.notice).toBe('Could not copy that side.')
  })
})

describe('applying a patch to a file', () => {
  it('hands back the file and what the patch makes of it, and loads nothing itself', async () => {
    const { store, world } = openComparison()
    world.picks = [fileAt('a.txt', 'one\ntwo\n'), { name: 'fix.patch', content: PATCH }]
    expect(await store.patchedSides()).toEqual({
      left: { path: '/tmp/a.txt', name: 'a.txt', content: 'one\ntwo\n' },
      right: { path: null, name: 'a.txt (patched)', content: 'one\n2\n' }
    })
    expect([store.left, store.notice]).toEqual([null, null])
  })

  it('has nothing to show where either pick was closed, refused, or holds no text', async () => {
    const patch = { name: 'fix.patch', content: PATCH }
    const outcomes = [
      [null],
      [{ name: 'a.bin', error: 'binary' }],
      [{ name: 'b.xlsx', kind: 'spreadsheet', sheets: [] }],
      [fileAt('a.txt'), null],
      [fileAt('a.txt'), { name: 'p.bin', error: 'binary' }],
      [fileAt('a.txt'), { ...patch, content: undefined }]
    ]
    for (const picks of outcomes) {
      const { store, world } = openComparison()
      world.picks = [...picks]
      expect(await store.patchedSides()).toBeNull()
      expect(store.notice).toBeNull()
    }
  })

  it('says so for a file that is no unified diff', async () => {
    const { store, world } = openComparison()
    world.picks = [fileAt('a.txt'), { name: 'notes.txt', content: 'no hunks here' }]
    expect(await store.patchedSides()).toBeNull()
    expect(store.notice).toBe('"notes.txt" is not a unified diff.')
  })

  it('says how many hunks did not match, and still shows the rest', async () => {
    const { store, world } = openComparison()
    world.picks = [fileAt('a.txt', 'different\n'), { name: 'fix.patch', content: PATCH }]
    expect((await store.patchedSides())?.right.content).toBe('different\n')
    expect(store.notice).toBe("Applied — 1 hunk(s) didn't match the base and were skipped.")
  })
})

describe('exporting', () => {
  it('writes the comparison as an HTML page named after both sides', async () => {
    const { store, world } = textPair()
    await store.exportDiff()
    expect(world.exports).toMatchObject([{ format: 'html', name: 'a.txt-vs-b.txt' }])
    expect(world.exports[0]?.text).toContain('<h1>a.txt ↔ b.txt</h1>')
    expect(world.exports[0]?.text).toContain('<td>two</td>')
    expect(store.notice).toBe('Exported diff to HTML.')
  })

  it('writes what was typed while pasting', async () => {
    const { store, world } = openComparison()
    store.mode = 'paste'
    store.pasteRight = 'typed'
    await store.exportDiff()
    expect(world.exports).toMatchObject([{ name: 'Left-vs-Right' }])
    expect(world.exports[0]?.text).toContain('<td>typed</td>')
  })

  it('says why there is nothing to write', async () => {
    expect(await exportRefusal(openComparison())).toEqual(['Nothing to export yet.', []])
    expect(await exportRefusal(loadedPair(BIG, BIG))).toEqual([
      'Too large to export — an HTML export embeds both files.',
      []
    ])
    expect(
      await exportRefusal(loadedPair(fileAt('a.txt', lines(4001)), fileAt('b.txt', 'x')))
    ).toEqual(['This comparison is too large to export.', []])
  })

  it('says nothing where the save was not made', async () => {
    for (const answer of [null, { canceled: true }, { error: 'bad-args' }]) {
      const { store, world } = textPair()
      world.exportAnswer = answer
      await store.exportDiff()
      expect([world.exports.length, store.notice]).toEqual([1, null])
    }
  })

  it('writes the changes of a grid as CSV, named after both sides, and says how many', async () => {
    const sheets = diffWorkbooks(
      [
        {
          name: 'S',
          rows: [
            ['K', 'V'],
            ['a', 1],
            ['b', 2]
          ]
        }
      ],
      [
        {
          name: 'S',
          rows: [
            ['K', 'V'],
            ['a', 5],
            ['b', 6]
          ]
        }
      ]
    )
    const { store, world } = loadedPair(
      { ...BOOK, name: 'old.xlsx' },
      { ...BOOK, name: 'new.xlsx' }
    )
    await store.exportChangeRegister(sheets)
    expect(world.exports).toEqual([
      {
        text: 'Sheet,Cell,Column,Change,Before,After\r\nS,B2,V,Value,1,5\r\nS,B3,V,Value,2,6',
        format: 'csv',
        name: 'old.xlsx-vs-new.xlsx-changes'
      }
    ])
    expect(store.notice).toBe('Exported 2 changes.')
  })

  it('writes no register where nothing changed, and names one with no sides left and right', async () => {
    const { store, world } = openComparison()
    await store.exportChangeRegister([])
    expect([world.exports, store.notice]).toEqual([[], 'No changes to export.'])
    world.exportAnswer = null
    const sheets = diffWorkbooks(
      [{ name: 'S', rows: [['K'], ['a']] }],
      [{ name: 'S', rows: [['K'], ['b']] }]
    )
    await store.exportChangeRegister(sheets)
    expect([world.exports[0]?.name, store.notice]).toEqual([
      'left-vs-right-changes',
      'No changes to export.'
    ])
  })
})

describe('snippets', () => {
  it('are compared by dropping them, as sides that know which snippet they are', async () => {
    const one = await storeAfterDrop(['s1'])
    expect([one.left, one.right]).toEqual([
      { path: null, name: 'Deploy config', content: '{"a":1}', snippetId: 's1' },
      null
    ])
    const two = await storeAfterDrop(['s1', 's2'])
    expect(two.right).toMatchObject({ content: 'second', snippetId: 's2' })
    expect(two.right?.name).toMatch(/^Untitled \d{4}-\d{2}-\d{2} /u)
    expect((await storeAfterDrop(['s1'], 'right')).right?.snippetId).toBe('s1')
  })

  it('go through the same prompt as dropped files', async () => {
    const { store } = openComparison({ snippets: LIBRARY })
    store.receive('left', fileAt('a.txt'))
    store.receive('right', fileAt('b.txt'))
    await store.dropSnippets(['s1'])
    expect([store.left?.name, store.pendingReplace]).toMatchObject(['a.txt', [{ snippetId: 's1' }]])
  })

  it('are not compared where one is hidden, and an id the library does not hold is passed over', async () => {
    const hidden = await storeAfterDrop(['s1', 's3'])
    expect([hidden.left, hidden.notice]).toEqual([null, 'Hidden snippets can’t be compared.'])
    const unknown = await storeAfterDrop(['nope', 's1'])
    expect([unknown.left?.snippetId, unknown.notice]).toEqual(['s1', null])
    expect((await storeAfterDrop(['nope'])).left).toBeNull()
  })

  it('are imported from a file, and the outcome is said', async () => {
    expect(await importNotice({ ok: true, value: 3 })).toBe('Imported 3 snippets.')
    expect(await importNotice({ ok: true, value: 1 })).toBe('Imported one snippet.')
    expect(await importNotice({ ok: true, value: 0 })).toBe('No snippets found to import.')
    expect(await importNotice({ ok: false, error: 'too-large' })).toBe(
      'That file is too large to import.'
    )
    expect(await importNotice({ ok: false, error: 'unreadable' })).toBe('Could not read that file.')
    expect(await importNotice({ ok: false, error: 'cancelled' })).toBeNull()
  })

  it('are made from the clipboard, named by the minute, and opened in the editor', async () => {
    const { store, world } = openComparison()
    await store.saveClipboardSnippet('{"a": 1}')
    expect(world.created).toMatchObject([{ content: '{"a": 1}', language: 'json' }])
    expect(world.created[0]?.['name']).toMatch(/^Clipboard - /u)
    expect(world.editing()).toBe('created-1')
  })

  it('are not made from an empty clipboard', async () => {
    for (const text of ['', '  \n', null, undefined]) {
      const { store, world } = openComparison()
      await store.saveClipboardSnippet(text)
      expect([world.created, store.notice]).toEqual([[], 'The clipboard is empty.'])
    }
  })
})

describe('what the launcher picked', () => {
  it('opens a snippet in the editor, reading the library again for one it does not know', async () => {
    const { store, world } = openComparison({
      snippets: [{ id: 's1', name: 'Known', content: 'x' }]
    })
    await store.openFromQuickLook({ kind: 'snippet', id: 's1' })
    expect([world.editing(), world.reloads()]).toEqual(['s1', 0])
    await store.openFromQuickLook({ kind: 'snippet', id: 'fresh' })
    expect([world.editing(), world.reloads()]).toEqual(['fresh', 1])
  })

  it('reopens a saved diff, as saved', async () => {
    const { store } = openComparison({
      saved: { d1: { mode: 'paste', pasteLeft: 'L', pasteRight: 'R', left: null, right: null } }
    })
    await store.openFromQuickLook({ kind: 'diff', id: 'd1' })
    expect([store.mode, store.pasteLeft, store.pasteRight, store.diffSaved]).toEqual([
      'paste',
      'L',
      'R',
      true
    ])
  })

  it('does nothing for a pick with no id, or a diff that is not there', async () => {
    const { store, world } = openComparison()
    store.pasteLeft = 'kept'
    await store.openFromQuickLook(null)
    await store.openFromQuickLook({ kind: 'snippet' })
    await store.openFromQuickLook({ kind: 'diff', id: 'gone' })
    expect([world.editing(), store.pasteLeft, store.diffSaved]).toEqual([null, 'kept', false])
  })
})
