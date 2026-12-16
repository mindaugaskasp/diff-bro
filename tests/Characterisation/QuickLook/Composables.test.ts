import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type Ref, nextTick, ref } from 'vue'
import {
  type KeyPress,
  type KeyWiring,
  type Library,
  composeSheet,
  handoff,
  launcherKeys,
  launcherRows
} from './composablesSubject'

const stored = vi.hoisted((): { settings: object; library: string | null } => ({
  settings: {},
  library: null
}))
vi.mock('../../../src/App/RendererProcess/Persistence/storedJson', () => ({
  ['storedJson']: (): unknown => stored.settings
}))
vi.mock('../../../src/App/RendererProcess/Persistence/storedText', () => ({
  ['storedText']: (name: string): string | null => (name === 'snippets' ? stored.library : null)
}))
vi.mock('../../../src/App/RendererProcess/Persistence/storeText', () => ({
  ['storeText']: (): void => undefined
}))

type Pressed = Omit<KeyPress, 'key' | 'preventDefault'>

const pressesOf =
  (onKeydown: (pressed: KeyPress) => void) =>
  (key: string, held: Pressed = {}): ReturnType<typeof vi.fn> => {
    const preventDefault = vi.fn()
    onKeydown({ key, preventDefault, ...held })
    return preventDefault
  }

const keysOver = (
  count = 3,
  start = 0,
  over: Partial<KeyWiring> = {}
): {
  selected: Ref<number>
  calls: Record<string, ReturnType<typeof vi.fn>>
  press: ReturnType<typeof pressesOf>
} => {
  const selected = ref(start)
  const calls = {
    onChoose: vi.fn(),
    onDismiss: vi.fn(),
    onCopy: vi.fn(),
    onOpen: vi.fn(),
    onNew: vi.fn()
  }
  const { onKeydown } = launcherKeys({ count: () => count, selected, ...calls, ...over })
  return { selected, calls, press: pressesOf(onKeydown) }
}
const caret = (start: number, end: number, text = ''): object => ({
  selectionStart: start,
  selectionEnd: end,
  value: text
})

describe('the arrows in the list', () => {
  it('move the selection a row at a time, and stop at either end', () => {
    const keys = keysOver(3, 0)
    keys.press('ArrowDown')
    expect(keys.selected.value).toBe(1)
    keys.press('ArrowDown')
    keys.press('ArrowDown')
    expect(keys.selected.value).toBe(2)
    keys.press('ArrowUp')
    keys.press('ArrowUp')
    keys.press('ArrowUp')
    expect(keys.selected.value).toBe(0)
  })

  it('step over a row that cannot hold the selection, and stay put rather than land on one', () => {
    const labels = new Set([0, 3])
    const keys = keysOver(6, 2, { isSelectable: (row) => !labels.has(row) })
    keys.press('ArrowDown')
    expect(keys.selected.value).toBe(4)
    keys.press('ArrowUp')
    expect(keys.selected.value).toBe(2)
    keys.selected.value = 1
    keys.press('ArrowUp')
    expect(keys.selected.value).toBe(1)
  })

  it('are taken from the input, as Enter and Escape are, and other keys are left to it', () => {
    const keys = keysOver()
    for (const key of ['ArrowDown', 'ArrowUp', 'Enter', 'Escape']) {
      expect(keys.press(key)).toHaveBeenCalled()
    }
    expect(keys.press('a')).not.toHaveBeenCalled()
    expect([
      keys.calls['onChoose']?.mock.calls.length,
      keys.calls['onDismiss']?.mock.calls.length
    ]).toEqual([1, 1])
  })
})

describe('Enter', () => {
  it('chooses the row, or opens it in the main window with Cmd or Ctrl held', () => {
    const keys = keysOver(3, 2)
    keys.press('Enter')
    keys.press('Enter', { metaKey: true })
    keys.press('Enter', { ctrlKey: true })
    expect([keys.calls['onChoose']?.mock.calls, keys.calls['onOpen']?.mock.calls]).toEqual([
      [[2]],
      [[2], [2]]
    ])
  })

  it('does nothing on an empty list, and still keeps the key', () => {
    const keys = keysOver(0)
    expect(keys.press('Enter')).toHaveBeenCalled()
    keys.press('Enter', { metaKey: true })
    expect([keys.calls['onChoose']?.mock.calls, keys.calls['onOpen']?.mock.calls]).toEqual([[], []])
  })
})

describe('Escape and the left arrow', () => {
  it('dismiss with Escape, and never with the left arrow', () => {
    const keys = keysOver(3, 1)
    keys.press('ArrowLeft', { target: caret(0, 0, 'auth') })
    expect(keys.calls['onDismiss']).not.toHaveBeenCalled()
    keys.press('Escape')
    expect(keys.calls['onDismiss']).toHaveBeenCalledTimes(1)
  })

  it('step back a level from the start of the query, where there is one', () => {
    const hasCollapsed = vi.fn(() => true)
    const keys = keysOver(3, 0, { hasCollapsed })
    expect(keys.press('ArrowLeft', { target: caret(0, 0) })).toHaveBeenCalled()
    expect(keys.press('ArrowLeft', { target: caret(2, 2, 'auth') })).not.toHaveBeenCalled()
    expect(keys.press('ArrowLeft', { target: caret(0, 2, 'auth') })).not.toHaveBeenCalled()
    expect(hasCollapsed).toHaveBeenCalledTimes(1)
    const none = keysOver(3, 0, { hasCollapsed: () => false })
    expect(none.press('ArrowLeft', { target: caret(0, 0) })).not.toHaveBeenCalled()
  })
})

describe('the right arrow', () => {
  it('drills in only from the end of the query, and keeps the key where that did something', () => {
    const hasExpanded = vi.fn(() => true)
    const keys = keysOver(3, 0, { hasExpanded })
    expect(keys.press('ArrowRight', { target: caret(4, 4, 'json') })).toHaveBeenCalled()
    expect(keys.press('ArrowRight', { target: caret(1, 1, 'json') })).not.toHaveBeenCalled()
    expect(keys.press('ArrowRight', { target: caret(2, 4, 'json') })).not.toHaveBeenCalled()
    expect(keys.press('ArrowRight')).toHaveBeenCalled()
    expect(hasExpanded).toHaveBeenCalledTimes(2)
    const declined = keysOver(3, 0, { hasExpanded: () => false })
    expect(declined.press('ArrowRight', { target: caret(4, 4, 'json') })).not.toHaveBeenCalled()
  })

  it('does nothing where the launcher has nothing to drill into', () => {
    expect(keysOver().press('ArrowRight', { target: caret(0, 0) })).not.toHaveBeenCalled()
    expect(keysOver().press('ArrowLeft', { target: caret(0, 0) })).not.toHaveBeenCalled()
  })
})

describe('Cmd or Ctrl and C', () => {
  it('copies the selected row, Shift or not, where nothing is selected in the input', () => {
    const keys = keysOver(3, 1)
    expect(keys.press('c', { metaKey: true, target: caret(2, 2) })).toHaveBeenCalled()
    keys.press('C', { ctrlKey: true, shiftKey: true, target: caret(0, 0) })
    keys.press('c', { metaKey: true })
    expect(keys.calls['onCopy']?.mock.calls).toEqual([[1], [1], [1]])
  })

  it('lets a selection in the input copy as it would, and copies nothing without a modifier or a row', () => {
    const keys = keysOver(3, 0)
    expect(keys.press('c', { metaKey: true, target: caret(0, 4) })).not.toHaveBeenCalled()
    keys.press('c', { target: caret(0, 0) })
    expect(keys.calls['onCopy']).not.toHaveBeenCalled()
    const empty = keysOver(0)
    expect(empty.press('c', { metaKey: true, target: caret(0, 0) })).toHaveBeenCalled()
    expect(empty.calls['onCopy']).not.toHaveBeenCalled()
  })
})

describe('Cmd or Ctrl and N', () => {
  it('starts a new snippet, on an empty list too, whatever the case of the letter', () => {
    for (const held of [{ metaKey: true }, { ctrlKey: true }]) {
      const keys = keysOver(0)
      expect(keys.press('N', held)).toHaveBeenCalled()
      expect(keys.calls['onNew']).toHaveBeenCalledTimes(1)
    }
  })

  it('leaves a plain n to the input, and leaves AltGr alone', () => {
    const keys = keysOver()
    expect(keys.press('n')).not.toHaveBeenCalled()
    expect(keys.press('n', { ctrlKey: true, altKey: true })).not.toHaveBeenCalled()
    expect(keys.press('m', { metaKey: true })).not.toHaveBeenCalled()
    expect(keys.calls['onNew']).not.toHaveBeenCalled()
  })

  it('needs nothing wired for it, nor for copy and open', async () => {
    const selected = { value: 0 }
    const { onKeydown } = launcherKeys({
      count: () => 2,
      selected,
      onChoose: vi.fn(),
      onDismiss: vi.fn()
    })
    const press = pressesOf(onKeydown)
    expect(
      [
        press('n', { metaKey: true }),
        press('c', { metaKey: true }),
        press('Enter', { metaKey: true })
      ].map((stop) => stop.mock.calls.length)
    ).toEqual([1, 1, 1])
    await nextTick()
  })
})

const entry = (id: string, over: Record<string, unknown> = {}): object => ({
  id,
  name: id,
  createdAt: 1,
  tags: [],
  language: 'json',
  ...over
})
const rowsOf = (
  entries: readonly object[]
): ReturnType<typeof launcherRows> & {
  query: ReturnType<typeof ref<string>>
  selected: ReturnType<typeof ref<number>>
} => {
  const query = ref('')
  const selected = ref(0)
  return { query, selected, ...launcherRows({ entries }, query, selected) }
}

describe('the rows of the launcher', () => {
  beforeEach(() => {
    stored.settings = {}
    stored.library = null
  })

  it('rest the selection on the first row, never on the label above it', () => {
    const rows = rowsOf([entry('pinned', { favorite: true })])
    expect(rows.results.value[0]).toMatchObject({ kind: 'label', id: 'pinned' })
    expect([rows.selected.value, rows.current.value?.['id']]).toEqual([1, 'pinned'])
  })

  it('list the tools the main window used last, read again on reset', () => {
    stored.settings = { recentTools: ['base64'] }
    const rows = rowsOf([entry('a')])
    const recent = (): unknown[] =>
      rows.results.value.filter((row) => row['isRecent'] === true).map((row) => row['id'])
    expect(recent()).toEqual(['base64'])
    stored.settings = { recentTools: ['json', 'base64'] }
    expect(recent()).toEqual(['base64'])
    rows.reset()
    expect(recent()).toEqual(['json', 'base64'])
    stored.settings = { recentTools: 'base64' }
    rows.reset()
    expect(recent()).toEqual([])
  })

  it('open the tools for a query one of them matches, landing just past their header', async () => {
    const rows = rowsOf([entry('a')])
    rows.query.value = 'base64'
    await nextTick()
    expect(rows.isToolsOpen.value).toBe(true)
    expect(rows.current.value).toMatchObject({ kind: 'command', id: 'base64' })
    rows.query.value = 'zzzz'
    await nextTick()
    expect([rows.isToolsOpen.value, rows.current.value?.['kind']]).toEqual([false, 'create'])
    rows.query.value = '  '
    await nextTick()
    expect(rows.isToolsOpen.value).toBe(false)
  })

  it('put the selection back on the tools header as the tools close', () => {
    const rows = rowsOf([entry('a')])
    rows.toggleFold('tools')
    expect(rows.isToolsOpen.value).toBe(true)
    rows.selected.value = rows.results.value.length - 1
    rows.toggleFold('tools')
    expect([rows.isToolsOpen.value, rows.current.value?.['kind']]).toEqual([false, 'tools'])
  })

  it('fold all but the three edited last under the library, and put the selection back on it as it closes', () => {
    const rows = rowsOf(
      ['a', 'b', 'c', 'd', 'e'].map((id, age) => entry(id, { updatedAt: 9 - age }))
    )
    const header = rows.results.value.findIndex((row) => row['kind'] === 'library')
    expect(rows.results.value[header]).toMatchObject({ id: '__library__', count: 2 })
    rows.toggleFold('library')
    expect(rows.isLibraryOpen.value).toBe(true)
    expect(rows.results.value.slice(header + 1, header + 3)).toMatchObject([
      { id: 'd', isFolded: true },
      { id: 'e', isFolded: true }
    ])
    rows.selected.value = header + 2
    rows.toggleFold('library')
    expect([rows.isLibraryOpen.value, rows.current.value?.['kind']]).toEqual([false, 'library'])
    rows.toggleFold('library')
    rows.toggleFold('tools')
    rows.reset()
    expect([rows.isLibraryOpen.value, rows.isToolsOpen.value]).toEqual([false, false])
  })

  it('start an empty library on the row that creates, under a word on why', () => {
    const rows = rowsOf([])
    expect(rows.results.value[0]).toEqual({
      kind: 'notice',
      id: 'empty',
      nameKey: 'quickLook.noSnippetsYet'
    })
    expect(rows.current.value).toEqual({ kind: 'create', id: '__create__', name: '' })
  })

  it('say the stored library cannot be read where it is no library, read again on reset', () => {
    stored.library = '{"entries": ['
    const rows = rowsOf([entry('a')])
    expect(rows.results.value[0]?.['id']).toBe('unreadable')
    stored.library = '{"entries": []}'
    expect(rows.results.value[0]?.['id']).toBe('unreadable')
    rows.reset()
    expect(rows.results.value[0]).toMatchObject({ kind: 'label', id: 'recent' })
  })

  it('land on the row asked for or the next that can hold it, and go to the top on reset', () => {
    const rows = rowsOf([entry('a', { createdAt: 3 }), entry('b', { createdAt: 2 })])
    rows.land(0)
    expect(rows.current.value?.['id']).toBe('a')
    rows.land(9)
    expect(rows.current.value?.['kind']).toBe('tools')
    rows.toggleFold('tools')
    rows.reset()
    expect([rows.isToolsOpen.value, rows.current.value?.['id']]).toEqual([false, 'a'])
  })
})

const libraryOf = (
  created: string | null = 'new-id'
): Library & { create: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn> } => ({
  create: vi.fn(async () => Promise.resolve(created)),
  update: vi.fn(async () => Promise.resolve(true))
})

describe('the sheet that writes a snippet', () => {
  it('opens empty, whatever was left in it', () => {
    const sheet = composeSheet(libraryOf())
    expect(sheet.isComposing.value).toBe(false)
    sheet.name.value = 'left over'
    sheet.body.value = 'left over'
    sheet.open()
    expect([
      sheet.isComposing.value,
      sheet.name.value,
      sheet.body.value,
      sheet.isEditing.value
    ]).toEqual([true, '', '', false])
  })

  it('opens on a name carried in from the query, with no body', () => {
    const sheet = composeSheet(libraryOf())
    sheet.open({ name: 'deploy rollback' })
    expect([sheet.name.value, sheet.body.value]).toEqual(['deploy rollback', ''])
  })

  it('creates with the language left to detection, closes, and says what it saved', async () => {
    const library = libraryOf()
    const onSaved = vi.fn()
    const sheet = composeSheet(library, { onSaved })
    sheet.open()
    sheet.name.value = 'auth token'
    sheet.body.value = 'ghp_xxx'
    expect(await sheet.save()).toBe('new-id')
    expect(library.create.mock.calls).toEqual([
      [{ name: 'auth token', content: 'ghp_xxx', language: 'auto', tags: [] }]
    ])
    expect([sheet.isComposing.value, onSaved.mock.calls]).toEqual([false, [['auth token']]])
  })

  it('saves with no name, but never with no body', async () => {
    const library = libraryOf()
    const sheet = composeSheet(library)
    sheet.open()
    sheet.body.value = '   '
    expect([sheet.canSave.value, await sheet.save()]).toEqual([false, null])
    sheet.body.value = 'something'
    expect(sheet.canSave.value).toBe(true)
    await sheet.save()
    expect(library.create).toHaveBeenCalledWith(expect.objectContaining({ name: '' }))
  })

  it('stays open where the library refused to keep the snippet', async () => {
    const onSaved = vi.fn()
    const sheet = composeSheet(libraryOf(null), { onSaved })
    sheet.open()
    sheet.body.value = 'text'
    expect(await sheet.save()).toBeNull()
    expect([sheet.isComposing.value, sheet.isSaving.value, onSaved.mock.calls]).toEqual([
      true,
      false,
      []
    ])
  })

  it('saves once while a save is under way', async () => {
    const library = libraryOf()
    const sheet = composeSheet(library)
    sheet.open()
    sheet.body.value = 'text'
    const first = sheet.save()
    expect([sheet.isSaving.value, sheet.canSave.value, await sheet.save()]).toEqual([
      true,
      false,
      null
    ])
    await first
    expect(library.create).toHaveBeenCalledTimes(1)
  })

  it('closes without saving when cancelled', () => {
    const library = libraryOf()
    const sheet = composeSheet(library)
    sheet.open()
    sheet.body.value = 'text'
    sheet.cancel()
    expect([sheet.isComposing.value, library.create.mock.calls]).toEqual([false, []])
  })
})

describe('the sheet, opened on a snippet that is kept', () => {
  it('updates it, saying whether its text moved, with the tags it has', async () => {
    const library = libraryOf()
    const onSaved = vi.fn()
    const sheet = composeSheet(library, { onSaved })
    sheet.open({ id: 'abc', name: 'Untitled snippet', content: 'token=1', tags: ['work'] })
    expect([sheet.isEditing.value, sheet.editingId.value, sheet.body.value]).toEqual([
      true,
      'abc',
      'token=1'
    ])
    sheet.name.value = 'Auth token'
    expect(await sheet.save()).toBe('abc')
    sheet.open({ id: 'abc', name: 'N', content: 'token=1' })
    sheet.body.value = 'token=2'
    await sheet.save()
    expect(library.update.mock.calls).toEqual([
      [
        'abc',
        {
          name: 'Auth token',
          content: 'token=1',
          language: 'auto',
          isContentChanged: false,
          tags: ['work']
        }
      ],
      ['abc', { name: 'N', content: 'token=2', language: 'auto', isContentChanged: true, tags: [] }]
    ])
    expect([library.create.mock.calls, onSaved.mock.calls]).toEqual([[], [['Auth token'], ['N']]])
  })

  it('creates again once it is opened on nothing', async () => {
    const library = libraryOf()
    const sheet = composeSheet(library)
    sheet.open({ id: 'abc', name: 'N', content: 'x' })
    sheet.open()
    sheet.body.value = 'fresh'
    await sheet.save()
    expect([library.create.mock.calls.length, library.update.mock.calls.length]).toEqual([1, 0])
  })
})

const settle = async (): Promise<void> => {
  await vi.advanceTimersByTimeAsync(300)
}

describe('the language of the sheet', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('is detected from the body once typing pauses', async () => {
    const sheet = composeSheet(libraryOf())
    sheet.open()
    expect(sheet.language.value).toBe('auto')
    sheet.body.value = 'SELECT id FROM orders;'
    await vi.advanceTimersByTimeAsync(249)
    expect(sheet.resolvedLanguage.value).toBe('plaintext')
    await vi.advanceTimersByTimeAsync(1)
    expect(sheet.resolvedLanguage.value).toBe('sql')
  })

  it('is the one chosen, whatever the body is, and detection catches up on going back', async () => {
    const sheet = composeSheet(libraryOf())
    sheet.open()
    sheet.language.value = 'plaintext'
    sheet.body.value = 'SELECT id FROM orders;'
    await settle()
    expect(sheet.resolvedLanguage.value).toBe('plaintext')
    sheet.language.value = 'auto'
    expect(sheet.resolvedLanguage.value).toBe('sql')
  })

  it('is saved as the choice and not the guess', async () => {
    const library = libraryOf()
    const sheet = composeSheet(library)
    sheet.open()
    sheet.body.value = 'SELECT id FROM orders;'
    await settle()
    await sheet.save()
    expect(library.create).toHaveBeenCalledWith(expect.objectContaining({ language: 'auto' }))
  })

  it('is auto again for the next sheet, and the kept one for a snippet that has one', async () => {
    const sheet = composeSheet(libraryOf())
    sheet.open()
    sheet.language.value = 'python'
    sheet.open({ name: 'next one' })
    expect(sheet.language.value).toBe('auto')
    sheet.open({ id: 'a', name: 'N', content: 'print(1)', language: 'python' })
    expect([sheet.language.value, sheet.resolvedLanguage.value]).toEqual(['python', 'python'])
    await settle()
  })
})

describe('a draft worth keeping', () => {
  it('is none while the sheet is shut, freshly opened, or opened on a name from the query', () => {
    const sheet = composeSheet(libraryOf())
    expect(sheet.isDirty.value).toBe(false)
    sheet.open({ name: 'deploy rollback' })
    expect(sheet.isDirty.value).toBe(false)
  })

  it('is a typed body or a changed name', () => {
    const sheet = composeSheet(libraryOf())
    sheet.open({ name: 'deploy rollback' })
    sheet.body.value = 'kubectl rollout undo'
    expect(sheet.isDirty.value).toBe(true)
    sheet.open({ id: 'a', name: 'N', content: 'x' })
    expect(sheet.isDirty.value).toBe(false)
    sheet.name.value = 'N2'
    expect(sheet.isDirty.value).toBe(true)
  })

  it('is none once the draft is saved or dropped', async () => {
    const sheet = composeSheet(libraryOf())
    sheet.open()
    sheet.body.value = 'text'
    await sheet.save()
    expect(sheet.isDirty.value).toBe(false)
    sheet.open()
    sheet.body.value = 'more'
    sheet.cancel()
    expect(sheet.isDirty.value).toBe(false)
  })
})

const sheetOn = (
  row: Record<string, unknown> | null
): ReturnType<typeof composeSheet> & { load: ReturnType<typeof vi.fn> } => {
  const load = vi.fn(async () => Promise.resolve('the whole stored body'))
  const sheet = composeSheet({ ...libraryOf(), load }, { current: ref(row) })
  return Object.assign(sheet, { load })
}

describe('the sheet, on the selected row', () => {
  it('opens on the whole of the kept body, never the preview', async () => {
    const sheet = sheetOn({
      kind: 'snippet',
      id: 'a',
      name: 'N',
      lang: 'sql',
      tags: ['x'],
      language: 'auto'
    })
    expect(sheet.canEdit.value).toBe(true)
    await sheet.editCurrent()
    expect(sheet.load.mock.calls).toEqual([['a']])
    expect([
      sheet.isComposing.value,
      sheet.body.value,
      sheet.name.value,
      sheet.editingId.value,
      sheet.language.value
    ]).toEqual([true, 'the whole stored body', 'N', 'a', 'auto'])
  })

  it('opens nothing for a secret, a diagram, a tool, no row, or a body that would not load', async () => {
    for (const row of [
      { kind: 'snippet', id: 'a', isSecret: true },
      { kind: 'snippet', id: 'a', lang: 'mermaid' },
      { kind: 'command', id: 'base64' },
      null
    ]) {
      const sheet = sheetOn(row)
      expect(sheet.canEdit.value).toBe(false)
      await sheet.editCurrent()
      expect([sheet.isComposing.value, sheet.load.mock.calls]).toEqual([false, []])
    }
    const lost = composeSheet(
      { ...libraryOf(), load: async () => Promise.resolve(null) },
      { current: ref({ kind: 'snippet', id: 'a', lang: 'sql' }) }
    )
    await lost.editCurrent()
    expect(lost.isComposing.value).toBe(false)
  })

  it('cannot edit without a row to edit', () => {
    expect(composeSheet(libraryOf()).canEdit.value).toBe(false)
  })
})

describe('taking a snippet with a copy', () => {
  const main: { hidden: number; copied: string[]; isRefusing: boolean } = {
    hidden: 0,
    copied: [],
    isRefusing: false
  }
  const rows = {
    value: [
      { kind: 'snippet', id: 's1', name: 'Deploy' },
      { kind: 'command', id: 'json', name: 'JSON' },
      { kind: 'snippet', id: 'gone', name: 'Gone' }
    ]
  }
  const library = {
    load: async (id: string): Promise<string | null> =>
      Promise.resolve(id === 'gone' ? null : `body of ${id}`)
  }

  beforeEach(() => {
    vi.useFakeTimers()
    Object.assign(main, { hidden: 0, copied: [], isRefusing: false })
    Reflect.set(window, 'api', {
      copyText: async (text: string) => {
        main.copied.push(text)
        return Promise.resolve(main.isRefusing ? { ok: false } : { ok: true })
      },
      quickLookHide: (): void => {
        main.hidden += 1
      }
    })
  })
  afterEach(() => {
    vi.useRealTimers()
    Reflect.deleteProperty(window, 'api')
  })

  it('copies the whole body through main, names what was taken, then fades and hides, staying faded', async () => {
    const taking = handoff(library, rows)
    await taking.copy(0)
    expect([
      main.copied,
      taking.copyCue.value,
      taking.copiedIndex.value,
      taking.isCopied.value
    ]).toEqual([['body of s1'], { name: 'Deploy' }, 0, true])
    await vi.advanceTimersByTimeAsync(599)
    expect(taking.isClosing.value).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    expect([taking.isClosing.value, main.hidden]).toEqual([true, 0])
    await vi.advanceTimersByTimeAsync(160)
    expect([taking.isClosing.value, main.hidden]).toEqual([true, 1])
  })

  it('copies nothing and says nothing for a tool or a missing row', async () => {
    const taking = handoff(library, rows)
    await taking.copy(1)
    await taking.copy(9)
    await vi.advanceTimersByTimeAsync(2000)
    expect([main.copied, taking.copyCue.value, main.hidden]).toEqual([[], null, 0])
  })

  it('says a copy was refused where the body will not load or the clipboard refuses it, and stays', async () => {
    const taking = handoff(library, rows)
    await taking.copy(2)
    expect([main.copied, taking.copyCue.value, taking.isCopied.value]).toEqual([
      [],
      'refused',
      false
    ])
    main.isRefusing = true
    await taking.copy(0)
    await vi.advanceTimersByTimeAsync(2000)
    expect([
      main.copied,
      taking.copyCue.value,
      taking.copiedIndex.value,
      taking.isClosing.value,
      main.hidden
    ]).toEqual([['body of s1'], 'refused', -1, false, 0])
  })

  it('fades once however often it is asked to while it fades', async () => {
    const taking = handoff(library, rows)
    taking.animateOut()
    taking.animateOut()
    await vi.advanceTimersByTimeAsync(2000)
    expect(main.hidden).toBe(1)
  })

  it('takes the output of a tool under its name with no row, and hides after the same pause', async () => {
    const taking = handoff(library, rows)
    await taking.take('{"a": 1}', 'JSON')
    expect([
      main.copied,
      taking.copyCue.value,
      taking.copiedIndex.value,
      taking.isCopied.value
    ]).toEqual([['{"a": 1}'], { name: 'JSON' }, -1, true])
    await vi.advanceTimersByTimeAsync(759)
    expect(main.hidden).toBe(0)
    await vi.advanceTimersByTimeAsync(1)
    expect(main.hidden).toBe(1)
  })

  it('says a refused take was refused, and stays', async () => {
    main.isRefusing = true
    const taking = handoff(library, rows)
    await taking.take('text', 'JSON')
    await vi.advanceTimersByTimeAsync(2000)
    expect([taking.copyCue.value, main.hidden]).toEqual(['refused', 0])
  })

  it('drops the cue when the reader moves on, and stays for them', async () => {
    const taking = handoff(library, rows)
    await taking.copy(0)
    taking.clearCue()
    expect([taking.copyCue.value, taking.copiedIndex.value, taking.isCopied.value]).toEqual([
      null,
      -1,
      false
    ])
    await vi.advanceTimersByTimeAsync(760)
    expect(main.hidden).toBe(0)
  })

  it('forgets what was taken on reset', async () => {
    const taking = handoff(library, rows)
    await taking.copy(0)
    taking.animateOut()
    taking.reset()
    expect([taking.copyCue.value, taking.copiedIndex.value, taking.isClosing.value]).toEqual([
      null,
      -1,
      false
    ])
  })
})
