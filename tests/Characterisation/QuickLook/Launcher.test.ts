import { type Mock, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { type FakeLibrary, type Launcher, launcherFocus, launcherOver } from './launcherSubject'

const main: { opened: object[]; copied: string[]; hidden: number } = {
  opened: [],
  copied: [],
  hidden: 0
}

const entry = (id: string, over: Record<string, unknown> = {}): Record<string, unknown> => ({
  id,
  name: id,
  createdAt: 1,
  language: 'json',
  secret: false,
  tags: [],
  history: [],
  ...over
})

const libraryOf = (
  entries: Record<string, unknown>[],
  created: string | null = 'new-id'
): FakeLibrary & {
  reload: Mock<FakeLibrary['reload']>
  create: Mock<FakeLibrary['create']>
  update: Mock<FakeLibrary['update']>
} => ({
  entries,
  reload: vi.fn<FakeLibrary['reload']>(),
  load: async (id) => Promise.resolve(`the whole body of ${id}`),
  create: vi.fn<FakeLibrary['create']>(async () => Promise.resolve(created)),
  update: vi.fn<FakeLibrary['update']>(async () => Promise.resolve(true))
})

const LIBRARY = [
  entry('notes', { createdAt: 4 }),
  entry('flow', { createdAt: 3, language: 'mermaid' }),
  entry('token', { createdAt: 2, secret: true })
]

const rowOf = (launcher: Launcher, id: string): number =>
  launcher.results.value.findIndex((row) => row['id'] === id)

// A row is chosen where it is selected: a click selects it first.
const pick = (launcher: Launcher, id: string): void => {
  const { selected } = launcher
  selected.value = rowOf(launcher, id)
  launcher.choose(selected.value)
}

// Since #292 a row reaches the main window once the card has faded, and the
// card stays faded until the launcher is summoned again.
const fadeAndSummon = (launcher: Launcher): void => {
  vi.advanceTimersByTime(160)
  launcher.refresh()
}

const keyDown = (key: string, held: object = {}): object => ({
  key,
  preventDefault: vi.fn(),
  ...held
})

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  Object.assign(main, { opened: [], copied: [], hidden: 0 })
  Reflect.set(window, 'api', {
    quickLookOpen: (payload: object): void => void main.opened.push(payload),
    copyText: async (text: string) => {
      main.copied.push(text)
      return Promise.resolve({ ok: true })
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

describe('choosing a row', () => {
  it('opens a snippet the launcher can show in its own sheet, on the whole body', async () => {
    const launcher = launcherOver(libraryOf(LIBRARY))
    pick(launcher, 'notes')
    await vi.advanceTimersByTimeAsync(0)
    expect([
      launcher.compose.isComposing.value,
      launcher.compose.body.value,
      launcher.compose.editingId.value
    ]).toEqual([true, 'the whole body of notes', 'notes'])
    expect(main.opened).toEqual([])
  })

  it('opens a diagram or a secret in the main window, by its kind and id alone', () => {
    const launcher = launcherOver(libraryOf(LIBRARY))
    pick(launcher, 'flow')
    fadeAndSummon(launcher)
    pick(launcher, 'token')
    vi.advanceTimersByTime(160)
    expect(main.opened).toEqual([
      { kind: 'snippet', id: 'flow' },
      { kind: 'snippet', id: 'token' }
    ])
    expect(launcher.compose.isComposing.value).toBe(false)
  })

  it('opens a tool in the launcher, and keeps its panel once it is left', () => {
    const launcher = launcherOver(libraryOf(LIBRARY))
    pick(launcher, '__tools__')
    expect(launcher.isToolsOpen.value).toBe(true)
    pick(launcher, 'json')
    expect(launcher.convertTool.value).toMatchObject({ id: 'json', panel: 'json' })
    expect(launcher.lastTool.value).toEqual(launcher.convertTool.value)
    launcher.exitConvert()
    expect([launcher.convertTool.value, launcher.lastTool.value?.id]).toEqual([null, 'json'])
    pick(launcher, '__tools__')
    expect(launcher.isToolsOpen.value).toBe(false)
  })

  it('opens the sheet on what was typed for the row that creates, and does nothing past the end', async () => {
    const launcher = launcherOver(libraryOf(LIBRARY))
    launcher.query.value = '  stuck orders  '
    await nextTick()
    launcher.choose(launcher.results.value.length - 1)
    expect([launcher.compose.isComposing.value, launcher.compose.name.value]).toEqual([
      true,
      'stuck orders'
    ])
    launcher.choose(99)
    expect(main.opened).toEqual([])
  })
})

describe('opening a row in the main window', () => {
  it('sends a snippet, and nothing for a tool or a label', () => {
    const launcher = launcherOver(libraryOf(LIBRARY))
    launcher.open(rowOf(launcher, 'notes'))
    launcher.open(rowOf(launcher, '__tools__'))
    launcher.open(0)
    launcher.open(99)
    vi.advanceTimersByTime(160)
    expect(main.opened).toEqual([{ kind: 'snippet', id: 'notes' }])
  })

  it('from the sheet, keeps a new draft first and sends what it was kept as', async () => {
    const library = libraryOf(LIBRARY)
    const launcher = launcherOver(library)
    launcher.choose(launcher.results.value.length - 1)
    launcher.query.value = 'x'
    await nextTick()
    launcher.choose(launcher.results.value.length - 1)
    launcher.compose.body.value = 'draft text'
    await launcher.openFromSheet()
    vi.advanceTimersByTime(160)
    expect([library.create.mock.calls.length, main.opened]).toEqual([
      1,
      [{ kind: 'snippet', id: 'new-id' }]
    ])
  })

  it('from the sheet, sends a kept snippet as it is, and keeps an edited one first', async () => {
    const library = libraryOf(LIBRARY)
    const launcher = launcherOver(library)
    pick(launcher, 'notes')
    await vi.advanceTimersByTimeAsync(0)
    await launcher.openFromSheet()
    vi.advanceTimersByTime(160)
    expect([library.update.mock.calls.length, main.opened]).toEqual([
      0,
      [{ kind: 'snippet', id: 'notes' }]
    ])
    launcher.compose.body.value = 'changed'
    launcher.refresh()
    await launcher.openFromSheet()
    vi.advanceTimersByTime(160)
    expect([library.update.mock.calls.length, main.opened.length]).toEqual([1, 2])
  })

  it('from the sheet, sends nothing where the draft could not be kept', async () => {
    const launcher = launcherOver(libraryOf(LIBRARY, null))
    launcher.query.value = 'x'
    await nextTick()
    launcher.choose(launcher.results.value.length - 1)
    launcher.compose.body.value = 'text'
    await launcher.openFromSheet()
    expect(main.opened).toEqual([])
  })
})

describe('a summons', () => {
  it('reads the library again and starts afresh', async () => {
    const library = libraryOf(LIBRARY)
    const launcher = launcherOver(library)
    launcher.query.value = 'not'
    await nextTick()
    await launcher.copy(rowOf(launcher, 'notes'))
    launcher.refresh()
    await nextTick()
    expect([
      library.reload.mock.calls.length,
      launcher.query.value,
      launcher.copyCue.value,
      launcher.copiedIndex.value
    ]).toEqual([1, '', null, -1])
    expect([launcher.isToolsOpen.value, launcher.isLibraryOpen.value]).toEqual([false, false])
  })

  it('keeps a draft with work in it, or a tool in use, and still reads the library', async () => {
    const library = libraryOf(LIBRARY)
    const launcher = launcherOver(library)
    launcher.query.value = 'draft'
    await nextTick()
    launcher.choose(launcher.results.value.length - 1)
    launcher.compose.body.value = 'half a thought'
    expect(launcher.isDraftKept.value).toBe(false)
    launcher.refresh()
    expect([
      launcher.compose.isComposing.value,
      launcher.query.value,
      launcher.isDraftKept.value
    ]).toEqual([true, 'draft', true])
    launcher.compose.body.value = ''
    launcher.compose.name.value = 'draft'
    const other = launcherOver(libraryOf(LIBRARY))
    pick(other, '__tools__')
    pick(other, 'json')
    other.refresh()
    expect(other.convertTool.value?.id).toBe('json')
    expect(library.reload).toHaveBeenCalledTimes(1)
  })
})

describe('the keys of the launcher', () => {
  it('keep the arrow from the field only where it did something', () => {
    const launcher = launcherOver(libraryOf(LIBRARY))
    const kept = (key: string): number => {
      const pressed = {
        key,
        preventDefault: vi.fn(),
        target: { selectionStart: 0, selectionEnd: 0, value: '', closest: (): null => null }
      }
      launcher.onKeydown(pressed)
      return pressed.preventDefault.mock.calls.length
    }
    expect([kept('ArrowRight'), kept('ArrowLeft')]).toEqual([0, 0])
    launcher.selected.value = rowOf(launcher, '__tools__')
    expect([kept('ArrowRight'), launcher.current.value?.['kind']]).toEqual([1, 'command'])
    expect([kept('ArrowRight'), launcher.convertTool.value?.id]).toEqual([
      1,
      launcher.current.value?.['id']
    ])
    launcher.exitConvert()
    expect([kept('ArrowLeft'), launcher.isToolsOpen.value]).toEqual([1, false])
    expect(kept('ArrowLeft')).toBe(0)
  })

  it('open the tools with the right arrow on their header, landing on the first, and open a tool with it', () => {
    const launcher = launcherOver(libraryOf(LIBRARY))
    launcher.selected.value = rowOf(launcher, '__tools__')
    launcher.onKeydown(keyDown('ArrowRight'))
    expect([launcher.isToolsOpen.value, launcher.current.value?.['kind']]).toEqual([
      true,
      'command'
    ])
    launcher.onKeydown(keyDown('ArrowRight'))
    expect(launcher.convertTool.value?.id).toBe(launcher.current.value?.['id'])
  })

  it('shut the tools with the left arrow, and do nothing with it on a snippet', () => {
    const launcher = launcherOver(libraryOf(LIBRARY))
    const field = { selectionStart: 0, selectionEnd: 0, value: '', closest: (): null => null }
    launcher.onKeydown(keyDown('ArrowRight', { target: field }))
    expect(launcher.isToolsOpen.value).toBe(false)
    launcher.selected.value = rowOf(launcher, '__tools__')
    launcher.onKeydown(keyDown('ArrowRight', { target: field }))
    const left = keyDown('ArrowLeft', { target: field })
    launcher.onKeydown(left)
    expect([launcher.isToolsOpen.value, launcher.current.value?.['kind']]).toEqual([false, 'tools'])
    launcher.onKeydown(keyDown('ArrowLeft', { target: field }))
    expect(launcher.isToolsOpen.value).toBe(false)
  })

  it('start a sheet on the query with Cmd or Ctrl and N, and copy the row with C', async () => {
    const launcher = launcherOver(libraryOf(LIBRARY))
    launcher.query.value = ' new idea '
    await nextTick()
    launcher.onKeydown(keyDown('n', { metaKey: true }))
    expect([launcher.compose.isComposing.value, launcher.compose.name.value]).toEqual([
      true,
      'new idea'
    ])
    const copier = launcherOver(libraryOf(LIBRARY))
    copier.onKeydown(keyDown('c', { ctrlKey: true }))
    await vi.advanceTimersByTimeAsync(0)
    expect([main.copied, copier.isCopied.value]).toEqual([['the whole body of notes'], true])
  })

  it('choose with Enter, open in the main window with Cmd and Enter, and fade the card with Escape', async () => {
    const launcher = launcherOver(libraryOf(LIBRARY))
    launcher.selected.value = rowOf(launcher, 'flow')
    launcher.onKeydown(keyDown('Enter'))
    fadeAndSummon(launcher)
    launcher.selected.value = rowOf(launcher, 'flow')
    launcher.onKeydown(keyDown('Enter', { metaKey: true }))
    fadeAndSummon(launcher)
    expect(main.opened).toEqual([
      { kind: 'snippet', id: 'flow' },
      { kind: 'snippet', id: 'flow' }
    ])
    launcher.onKeydown(keyDown('Escape'))
    expect(launcher.isClosing.value).toBe(true)
    await vi.advanceTimersByTimeAsync(160)
    expect([launcher.isClosing.value, main.hidden]).toEqual([true, 1])
    launcher.refresh()
    launcher.dismiss()
    await vi.advanceTimersByTimeAsync(160)
    expect(main.hidden).toBe(2)
  })

  it('never let the selection rest on a label', () => {
    const launcher = launcherOver(libraryOf([entry('pinned', { favorite: true }), entry('plain')]))
    expect(launcher.current.value?.['id']).toBe('pinned')
    launcher.onKeydown(keyDown('ArrowDown'))
    expect(launcher.current.value?.['id']).toBe('pinned')
    launcher.onKeydown(keyDown('ArrowDown'))
    expect(launcher.current.value?.['id']).toBe('plain')
    launcher.onKeydown(keyDown('ArrowUp'))
    expect(launcher.current.value?.['id']).toBe('pinned')
  })
})

const sizeOf = (launcher: Launcher): string => launcher.card.size.value.kind

describe('the card', () => {
  it('starts at the field alone, and the down arrow there brings out the shelf, selecting nothing new', () => {
    const launcher = launcherOver(libraryOf(LIBRARY))
    const selected = launcher.selected.value
    expect(sizeOf(launcher)).toBe('bare')
    const down = { key: 'ArrowDown', preventDefault: vi.fn() }
    launcher.onKeydown(down)
    expect([sizeOf(launcher), launcher.selected.value]).toEqual(['full', selected])
    expect(down.preventDefault).toHaveBeenCalledTimes(1)
    launcher.onKeydown(keyDown('ArrowDown'))
    expect(launcher.selected.value).toBe(selected + 1)
  })

  it('grows to fit what is typed, and goes back to the field alone as it empties', async () => {
    const launcher = launcherOver(libraryOf(LIBRARY))
    launcher.query.value = 'notes'
    await nextTick()
    expect(launcher.card.size.value).toEqual({ kind: 'fit', rows: 2 })
    launcher.query.value = ''
    await nextTick()
    expect(sizeOf(launcher)).toBe('bare')
  })

  it('is the whole card throughout where Start compact is off', async () => {
    localStorage.setItem('diffbro.settings', JSON.stringify({ quickLookCompact: false }))
    const launcher = launcherOver(libraryOf(LIBRARY))
    launcher.query.value = 'notes'
    await nextTick()
    launcher.query.value = ''
    await nextTick()
    launcher.refresh()
    expect([launcher.card.isCompact.value, sizeOf(launcher)]).toEqual([false, 'full'])
  })

  it('is the whole card while a tool is open, and comes back whole on a summons that keeps it', async () => {
    const launcher = launcherOver(libraryOf(LIBRARY))
    pick(launcher, '__tools__')
    pick(launcher, 'json')
    await nextTick()
    expect(sizeOf(launcher)).toBe('full')
    launcher.refresh()
    expect(sizeOf(launcher)).toBe('full')
    launcher.exitConvert()
    launcher.refresh()
    expect(sizeOf(launcher)).toBe('bare')
  })

  it('is put back to the field alone as it hides, ready for the next summons', async () => {
    const launcher = launcherOver(libraryOf(LIBRARY))
    launcher.card.showFull()
    launcher.dismiss()
    await vi.advanceTimersByTimeAsync(160)
    expect([main.hidden, sizeOf(launcher)]).toEqual([1, 'bare'])
  })
})

describe('the cue of a copy', () => {
  it('names what was copied on its row, and goes as the selection or the query moves', async () => {
    const launcher = launcherOver(libraryOf(LIBRARY))
    const row = rowOf(launcher, 'notes')
    await launcher.copy(row)
    expect([launcher.copyCue.value, launcher.copiedIndex.value]).toEqual([{ name: 'notes' }, row])
    launcher.selected.value = rowOf(launcher, 'flow')
    await nextTick()
    expect([launcher.copyCue.value, launcher.copiedIndex.value]).toEqual([null, -1])
    await launcher.copy(row)
    launcher.query.value = 'n'
    await nextTick()
    expect(launcher.copyCue.value).toBeNull()
  })

  it('puts the card away after the pause', async () => {
    const launcher = launcherOver(libraryOf(LIBRARY))
    await launcher.copy(rowOf(launcher, 'notes'))
    await vi.advanceTimersByTimeAsync(600 + 160)
    expect(main.hidden).toBe(1)
  })
})

describe('the output of a tool', () => {
  it('is copied under the name of the tool, with no row', async () => {
    const launcher = launcherOver(libraryOf(LIBRARY))
    await launcher.take('{"a": 1}', 'JSON')
    expect([main.copied, launcher.copyCue.value, launcher.copiedIndex.value]).toEqual([
      ['{"a": 1}'],
      { name: 'JSON' },
      -1
    ])
  })

  it('is kept as a new snippet: the tool shuts and the sheet opens on it', () => {
    const launcher = launcherOver(libraryOf(LIBRARY))
    pick(launcher, '__tools__')
    pick(launcher, 'json')
    launcher.keepAsSnippet('{"a": 1}', 'json')
    expect([
      launcher.convertTool.value,
      launcher.compose.isComposing.value,
      launcher.compose.body.value,
      launcher.compose.language.value,
      launcher.compose.editingId.value
    ]).toEqual([null, true, '{"a": 1}', 'json', null])
  })
})

const bandOf = (): { focus: Mock<() => void>; reclaim: Mock<() => void> } => ({
  focus: vi.fn<() => void>(),
  reclaim: vi.fn<() => void>()
})

const focusOver = (
  band: ReturnType<typeof bandOf> | null
): ReturnType<typeof launcherFocus> & {
  isComposing: ReturnType<typeof ref<boolean>>
  convertTool: ReturnType<typeof ref<object | null>>
  sheet: { focus: ReturnType<typeof vi.fn> }
} => {
  const isComposing = ref(false)
  const convertTool = ref<object | null>(null)
  const sheet = { focus: vi.fn() }
  const focus = launcherFocus({
    input: ref(band),
    composeEl: ref(sheet),
    isComposing,
    convertTool
  })
  return Object.assign(focus, { isComposing, convertTool, sheet })
}

describe('who holds the keyboard', () => {
  it('is the search band, which is focused and selects itself, once it is mounted', () => {
    const band = bandOf()
    focusOver(band).focusInput()
    expect(band.focus).toHaveBeenCalledTimes(1)
    expect(() => {
      focusOver(null).focusInput()
    }).not.toThrow()
  })

  it('goes back to the band on a click on a button, and stays in a field clicked', () => {
    const band = bandOf()
    const focus = focusOver(band)
    focus.reclaimKeyboard({ target: { closest: (): null => null } })
    focus.reclaimKeyboard({ target: { closest: (): object => ({}) } })
    expect(band.reclaim).toHaveBeenCalledTimes(1)
  })

  it('stays with the sheet or a tool while either is open', () => {
    const band = bandOf()
    const focus = focusOver(band)
    focus.isComposing.value = true
    focus.reclaimKeyboard({ target: { closest: (): null => null } })
    focus.isComposing.value = false
    focus.convertTool.value = { id: 'json' }
    focus.reclaimKeyboard({ target: { closest: (): null => null } })
    expect(band.reclaim).not.toHaveBeenCalled()
  })

  it('moves to the sheet as it opens, and back to the band as the sheet or a tool shuts', async () => {
    const band = bandOf()
    const focus = focusOver(band)
    focus.isComposing.value = true
    await nextTick()
    await nextTick()
    expect([focus.sheet.focus.mock.calls.length, band.focus.mock.calls.length]).toEqual([1, 0])
    focus.isComposing.value = false
    await nextTick()
    await nextTick()
    expect(band.focus).toHaveBeenCalledTimes(1)
    focus.convertTool.value = { id: 'json' }
    await nextTick()
    await nextTick()
    expect(band.focus).toHaveBeenCalledTimes(1)
    focus.convertTool.value = null
    await nextTick()
    await nextTick()
    expect(band.focus).toHaveBeenCalledTimes(2)
  })
})
