// A Monaco that keeps what its editors are asked, and hands a case the keys:
// type, paste, move the caret, finish a comparison.
interface Position {
  readonly lineNumber: number
  readonly column: number
}

interface IndentStyle {
  readonly ['insertSpaces']: boolean
  readonly tabSize: number
}

interface ContentChange {
  readonly ['isFlush']: boolean
}

interface FullRange {
  readonly startLineNumber: number
  readonly endLineNumber: number
}

interface Selected {
  readonly start: Position
  readonly end: Position
}

interface TextEdit {
  readonly range: FullRange
  readonly text: string
}

interface LineChange {
  readonly originalStartLineNumber: number
  readonly originalEndLineNumber: number
  readonly modifiedStartLineNumber: number
  readonly modifiedEndLineNumber: number
}

interface CreateOptions {
  readonly ['value']?: string
  readonly language?: string
  readonly [option: string]: unknown
}

type Options = Readonly<Record<string, unknown>>

const TWO_SPACED = /^ {2}\S/m
const FONT_SIZE = 14

function positionAt(text: string, offset: number): Position {
  const lines = text.slice(0, offset).split('\n')
  return { lineNumber: lines.length, column: (lines.at(-1) ?? '').length + 1 }
}

function offsetAt(text: string, position: Position): number {
  const before = text.split('\n').slice(0, position.lineNumber - 1)
  return before.reduce((sum, line) => sum + line.length + 1, 0) + position.column - 1
}

interface FakeModel {
  text: string
  language: string
  indent: IndentStyle
  isDisposed: boolean
  readonly ['getValue']: () => string
  readonly detectIndentation: (isSpaced: boolean, tabSize: number) => void
  readonly ['getOptions']: () => IndentStyle
  readonly ['getOffsetAt']: (position: Position) => number
  readonly ['getPositionAt']: (offset: number) => Position
  readonly ['getFullModelRange']: () => FullRange
  readonly dispose: () => void
}

function fakeModel(text: string, language: string): FakeModel {
  const model: FakeModel = {
    text,
    language,
    indent: { insertSpaces: true, tabSize: 4 },
    isDisposed: false,
    ['getValue']: () => model.text,
    detectIndentation: (isSpaced, tabSize): void => {
      model.indent = TWO_SPACED.test(model.text)
        ? { insertSpaces: true, tabSize: 2 }
        : { insertSpaces: isSpaced, tabSize }
    },
    ['getOptions']: () => model.indent,
    ['getOffsetAt']: (position) => offsetAt(model.text, position),
    ['getPositionAt']: (offset) => positionAt(model.text, offset),
    ['getFullModelRange']: () => ({
      startLineNumber: 1,
      endLineNumber: model.text.split('\n').length
    }),
    dispose: (): void => {
      model.isDisposed = true
    }
  }
  return model
}

interface Listeners {
  readonly content: ((change: ContentChange) => void)[]
  readonly cursor: ((moved: { position: Position }) => void)[]
  readonly paste: (() => void)[]
}

interface Counts {
  undoStops: number
  focus: number
  layout: number
  setValue: number
}

interface EditorState {
  readonly options: Options
  readonly model: FakeModel
  readonly updates: Options[]
  readonly edits: { source: string; text: string }[]
  readonly actionsRun: string[]
  readonly bindings: { keys: number; run: () => void }[]
  readonly counts: Counts
  readonly listeners: Listeners
  caret: { start: number; end: number }
  selected: Selected | null
  isDisposed: boolean
  isRefusingEdits: boolean
}

interface SelectionNow {
  readonly ['getStartPosition']: () => Position
  readonly ['getEndPosition']: () => Position
}

interface TextApi {
  readonly ['getModel']: () => FakeModel
  readonly ['getValue']: () => string
  readonly setValue: (text: string) => void
  readonly ['executeEdits']: (source: string, edits: readonly TextEdit[]) => boolean
  readonly pushUndoStop: () => void
  readonly ['getSelection']: () => SelectionNow
  readonly setSelection: (selection: Selected) => void
}

interface ViewApi {
  readonly focus: () => void
  readonly layout: () => void
  readonly ['getAction']: (id: string) => { run: () => void }
  readonly addAction: (action: { keybindings: number[]; run: () => void }) => {
    dispose: () => void
  }
  readonly updateOptions: (options: Options) => void
  readonly ['getOption']: (id: unknown) => { fontSize: number }
  readonly dispose: () => void
  readonly onDidChangeCursorPosition: (listener: Listeners['cursor'][number]) => void
  readonly onDidChangeModelContent: (listener: Listeners['content'][number]) => void
  readonly onDidChangeModel: (listener: () => void) => void
  readonly onDidPaste: (listener: () => void) => void
}

interface Hands {
  readonly typeText: (text: string) => void
  readonly paste: (text: string) => void
  readonly moveCaret: (position: Position) => void
  readonly select: (start: number, end: number) => void
}

export type FakeCodeEditor = EditorState & TextApi & ViewApi & Hands

function emitContent(state: EditorState, change: ContentChange): void {
  for (const listener of state.listeners.content) listener(change)
}

function isReplaced(state: EditorState, source: string, edits: readonly TextEdit[]): boolean {
  if (state.isRefusingEdits) return false
  const { model } = state
  const text = edits[0]?.text ?? ''
  state.edits.push({ source, text })
  model.text = text
  emitContent(state, { isFlush: false })
  return true
}

function textApi(state: EditorState): TextApi {
  const { model, counts } = state
  return {
    ['getModel']: () => model,
    ['getValue']: () => model.text,
    setValue: (text): void => {
      model.text = text
      counts.setValue += 1
      emitContent(state, { isFlush: true })
    },
    ['executeEdits']: (source, edits) => isReplaced(state, source, edits),
    pushUndoStop: (): void => {
      counts.undoStops += 1
    },
    ['getSelection']: () => ({
      ['getStartPosition']: () => positionAt(model.text, state.caret.start),
      ['getEndPosition']: () => positionAt(model.text, state.caret.end)
    }),
    setSelection: (selection): void => {
      Object.assign(state, { selected: selection })
    }
  }
}

function viewApi(state: EditorState): ViewApi {
  const { counts, listeners } = state
  return {
    focus: (): void => {
      counts.focus += 1
    },
    layout: (): void => {
      counts.layout += 1
    },
    ['getAction']: (id) => ({ run: (): number => state.actionsRun.push(id) }),
    addAction: ({ keybindings, run }): { dispose: () => void } => {
      for (const keys of keybindings) state.bindings.push({ keys, run })
      return { dispose: (): void => undefined }
    },
    updateOptions: (options): void => {
      state.updates.push(options)
    },
    ['getOption']: () => ({ fontSize: FONT_SIZE }),
    dispose: (): void => {
      Object.assign(state, { isDisposed: true })
    },
    onDidChangeCursorPosition: (listener): void => {
      listeners.cursor.push(listener)
    },
    onDidChangeModelContent: (listener): void => {
      listeners.content.push(listener)
    },
    onDidChangeModel: (): void => undefined,
    onDidPaste: (listener): void => {
      listeners.paste.push(listener)
    }
  }
}

function handsOf(state: EditorState): Hands {
  const { model, listeners } = state
  return {
    typeText: (text): void => {
      model.text += text
      emitContent(state, { isFlush: false })
    },
    paste: (text): void => {
      model.text += text
      emitContent(state, { isFlush: false })
      for (const listener of listeners.paste) listener()
    },
    moveCaret: (position): void => {
      for (const listener of listeners.cursor) listener({ position })
    },
    select: (start, end): void => {
      Object.assign(state, { caret: { start, end } })
    }
  }
}

function stateOf(options: CreateOptions): EditorState {
  return {
    options,
    model: fakeModel(options.value ?? '', options.language ?? ''),
    updates: [],
    edits: [],
    actionsRun: [],
    bindings: [],
    counts: { undoStops: 0, focus: 0, layout: 0, setValue: 0 },
    listeners: { content: [], cursor: [], paste: [] },
    caret: { start: 0, end: 0 },
    selected: null,
    isDisposed: false,
    isRefusingEdits: false
  }
}

function fakeCodeEditor(options: CreateOptions): FakeCodeEditor {
  const state = stateOf(options)
  return Object.assign(state, textApi(state), viewApi(state), handsOf(state))
}

interface ShownModels {
  readonly original: FakeModel
  readonly modified: FakeModel
}

export interface FakeDiffEditor {
  readonly options: Options
  readonly modifiedSide: FakeCodeEditor
  readonly updates: Options[]
  readonly diffListeners: (() => void)[]
  shown: ShownModels | null
  lineChanges: LineChange[] | null
  isDisposed: boolean
  layouts: number
  readonly ['getModifiedEditor']: () => FakeCodeEditor
  readonly ['getLineChanges']: () => LineChange[] | null
  readonly setModel: (models: ShownModels) => void
  readonly onDidUpdateDiff: (listener: () => void) => void
  readonly updateOptions: (options: Options) => void
  readonly layout: () => void
  readonly dispose: () => void
  readonly finishDiff: (changes: LineChange[]) => void
}

function fakeDiffEditor(options: Options): FakeDiffEditor {
  const diff: FakeDiffEditor = {
    options,
    modifiedSide: fakeCodeEditor({}),
    updates: [],
    diffListeners: [],
    shown: null,
    lineChanges: null,
    isDisposed: false,
    layouts: 0,
    ['getModifiedEditor']: () => diff.modifiedSide,
    ['getLineChanges']: () => diff.lineChanges,
    setModel: (models): void => {
      diff.shown = models
    },
    onDidUpdateDiff: (listener): void => {
      diff.diffListeners.push(listener)
    },
    updateOptions: (changed): void => {
      diff.updates.push(changed)
    },
    layout: (): void => {
      diff.layouts += 1
    },
    dispose: (): void => {
      diff.isDisposed = true
    },
    finishDiff: (changes): void => {
      diff.lineChanges = changes
      for (const listener of diff.diffListeners) listener()
    }
  }
  return diff
}

export interface MonacoRecord {
  readonly editors: FakeCodeEditor[]
  readonly diffEditors: FakeDiffEditor[]
  readonly models: FakeModel[]
  readonly definedThemes: { name: string; theme: unknown }[]
  readonly shownThemes: string[]
  remeasures: number
  isRefusingThemes: boolean
}

export const monaco: MonacoRecord = {
  editors: [],
  diffEditors: [],
  models: [],
  definedThemes: [],
  shownThemes: [],
  remeasures: 0,
  isRefusingThemes: false
}

export function resetMonaco(): void {
  for (const kept of [monaco.editors, monaco.diffEditors, monaco.models]) kept.length = 0
  monaco.definedThemes.length = 0
  monaco.shownThemes.length = 0
  monaco.remeasures = 0
  monaco.isRefusingThemes = false
}

const editorNamespace = {
  create: (_container: HTMLElement, options: CreateOptions): FakeCodeEditor => {
    const editor = fakeCodeEditor(options)
    monaco.editors.push(editor)
    return editor
  },
  createDiffEditor: (_container: HTMLElement, options: Options): FakeDiffEditor => {
    const diff = fakeDiffEditor(options)
    monaco.diffEditors.push(diff)
    return diff
  },
  createModel: (text: string, language: string): FakeModel => {
    const model = fakeModel(text, language)
    monaco.models.push(model)
    return model
  },
  setModelLanguage: (model: FakeModel, language: string): void => {
    Object.assign(model, { language })
  },
  defineTheme: (name: string, theme: unknown): void => {
    if (monaco.isRefusingThemes) throw new Error('a colour Monaco cannot parse')
    monaco.definedThemes.push({ name, theme })
  },
  setTheme: (name: string): void => {
    monaco.shownThemes.push(name)
  },
  remeasureFonts: (): void => {
    monaco.remeasures += 1
  }
}

const isRecord = (given: unknown): given is Record<string, unknown> =>
  typeof given === 'object' && given !== null

// Monaco's real key codes: Ctrl/Cmd and F.
export const FIND_KEYS = 2048 | 36

// The test stub of Monaco, with this one's editors in place of its own.
export function monacoModule(stub: unknown): Record<string, unknown> {
  const { editor: stubEditor, ...rest } = isRecord(stub) ? stub : {}
  return {
    ...rest,
    editor: { ...(isRecord(stubEditor) ? stubEditor : {}), ...editorNamespace },
    Selection: { fromPositions: (start: Position, end: Position): Selected => ({ start, end }) },
    KeyMod: { CtrlCmd: 2048 },
    KeyCode: { KeyF: 36 }
  }
}
