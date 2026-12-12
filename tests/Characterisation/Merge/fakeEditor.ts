// An editor small enough to reason about and real enough to catch what
// matters: text held as text, edits that land between two positions, and
// decorations that move with the text around them as the real editor's do.

export interface Range {
  readonly startLineNumber: number
  readonly startColumn: number
  readonly endLineNumber: number
  readonly endColumn: number
}

export interface Decoration {
  readonly range: Range
  readonly options: Readonly<Record<string, unknown>>
}

export interface FakeEditor {
  readonly isReadOnly: boolean
  readonly text: () => string
  readonly setText: (text: string) => void
  readonly eol: () => string
  readonly lineCount: () => number
  // The column after a line's last character.
  readonly lineEnd: (line: number) => number
  readonly textIn: (range: Range) => string
  readonly rangeOf: (id: string) => Range | null
  readonly decorate: (removed: readonly string[], added: readonly Decoration[]) => string[]
  readonly replace: (range: Range, text: string) => void
  readonly onScroll: (listener: () => void) => void
  readonly onChange: (listener: () => void) => void
  readonly topOf: (line: number) => number
  readonly height: () => number
  readonly scrollTop: () => number
  readonly scrollTo: (top: number) => void
  // Brings a line to the middle, puts the caret on it and takes the focus.
  readonly reveal: (line: number) => void
  readonly dispose: () => void
  // ── what the suites read ──
  // Every decoration, in the order it sits in the text.
  readonly decorations: () => Decoration[]
  // The lines brought into view, in order.
  readonly revealedLines: () => number[]
  readonly isDisposed: () => boolean
  // Someone types over a whole line.
  readonly typeOver: (line: number, text: string) => void
}

interface State {
  text: string
  top: number
  nextId: number
  isDisposed: boolean
  readonly placed: Map<string, Decoration>
  readonly revealed: number[]
  readonly onScroll: (() => void)[]
  readonly onChange: (() => void)[]
}

const LINE_PIXELS = 20
const VIEW_PIXELS = 400

const linesOf = (text: string): string[] => text.split(/\r?\n/)

function offsetOf(text: string, line: number, column: number): number {
  const before = text.split(/(?<=\n)/).slice(0, line - 1)
  return before.join('').length + column - 1
}

const startOf = (text: string, range: Range): number =>
  offsetOf(text, range.startLineNumber, range.startColumn)
const endOf = (text: string, range: Range): number =>
  offsetOf(text, range.endLineNumber, range.endColumn)

function positionAt(text: string, offset: number): { line: number; column: number } {
  const before = text.slice(0, offset).split(/(?<=\n)/)
  const last = before.at(-1) ?? ''
  if (last.endsWith('\n')) return { line: before.length + 1, column: 1 }
  return { line: before.length, column: last.length + 1 }
}

// Where an offset lands once the text between two offsets is replaced.
function shiftedOffset(
  offset: number,
  edit: { start: number; end: number; grown: number }
): number {
  if (offset <= edit.start) return offset
  return offset >= edit.end ? offset + edit.grown : edit.start
}

function replaceIn(state: State, range: Range, text: string): void {
  const before = state.text
  const edit = { start: startOf(before, range), end: endOf(before, range), grown: 0 }
  const grown = text.length - (edit.end - edit.start)
  const after = before.slice(0, edit.start) + text + before.slice(edit.end)
  for (const [id, decoration] of state.placed) {
    const first = positionAt(
      after,
      shiftedOffset(startOf(before, decoration.range), { ...edit, grown })
    )
    const last = positionAt(
      after,
      shiftedOffset(endOf(before, decoration.range), { ...edit, grown })
    )
    const start = { startLineNumber: first.line, startColumn: first.column }
    state.placed.set(id, {
      ...decoration,
      range: { ...start, endLineNumber: last.line, endColumn: last.column }
    })
  }
  Object.assign(state, { text: after })
  for (const listener of state.onChange) listener()
}

type TextPart = Pick<FakeEditor, 'text' | 'setText' | 'eol' | 'lineCount' | 'lineEnd' | 'textIn'> &
  Pick<FakeEditor, 'replace' | 'typeOver' | 'onChange'>

function textPart(state: State): TextPart {
  const lineEnd = (line: number): number => (linesOf(state.text)[line - 1] ?? '').length + 1
  return {
    text: () => state.text,
    setText: (text): void => void Object.assign(state, { text }),
    eol: () => (state.text.includes('\r\n') ? '\r\n' : '\n'),
    lineCount: () => linesOf(state.text).length,
    lineEnd,
    textIn: (range) => state.text.slice(startOf(state.text, range), endOf(state.text, range)),
    replace: (range, text): void => {
      replaceIn(state, range, text)
    },
    typeOver: (line, text): void => {
      const whole = {
        startLineNumber: line,
        startColumn: 1,
        endLineNumber: line,
        endColumn: lineEnd(line)
      }
      replaceIn(state, whole, text)
    },
    onChange: (listener): void => void state.onChange.push(listener)
  }
}

type DecorationPart = Pick<FakeEditor, 'rangeOf' | 'decorate' | 'decorations'>

function decorationPart(state: State): DecorationPart {
  const order = (decoration: Decoration): number => startOf(state.text, decoration.range)
  return {
    rangeOf: (id) => state.placed.get(id)?.range ?? null,
    decorate: (removed, added): string[] => {
      for (const id of removed) state.placed.delete(id)
      return added.map((decoration) => {
        Object.assign(state, { nextId: state.nextId + 1 })
        state.placed.set(`d${String(state.nextId)}`, decoration)
        return `d${String(state.nextId)}`
      })
    },
    decorations: () =>
      [...state.placed.values()].toSorted(
        (first, second) =>
          order(first) - order(second) ||
          endOf(state.text, first.range) - endOf(state.text, second.range)
      )
  }
}

type ViewPart = Omit<FakeEditor, keyof TextPart | keyof DecorationPart | 'isReadOnly'>

function viewPart(state: State): ViewPart {
  return {
    onScroll: (listener): void => void state.onScroll.push(listener),
    topOf: (line) => (line - 1) * LINE_PIXELS,
    height: () => VIEW_PIXELS,
    scrollTop: () => state.top,
    scrollTo: (top): void => {
      Object.assign(state, { top })
      for (const listener of state.onScroll) listener()
    },
    reveal: (line): void => void state.revealed.push(line),
    dispose: (): void => void Object.assign(state, { isDisposed: true }),
    revealedLines: () => [...state.revealed],
    isDisposed: () => state.isDisposed
  }
}

export function fakeEditor(text: string, isReadOnly: boolean): FakeEditor {
  const state: State = {
    text,
    top: 0,
    nextId: 0,
    isDisposed: false,
    placed: new Map(),
    revealed: [],
    onScroll: [],
    onChange: []
  }
  return { isReadOnly, ...textPart(state), ...decorationPart(state), ...viewPart(state) }
}
