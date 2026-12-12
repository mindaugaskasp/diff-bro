// The one file that knows where the window's side of a merge lives: the two
// stores, the three panes over their editors, the key that steps through the
// regions and the panes' widths. The suites beside it are frozen through the
// conversion; only these bindings move.
//
// Main is a script that answers by meaning, and the editors are fakes.
import * as monaco from 'monaco-editor'
import { createPinia, setActivePinia } from 'pinia'
import { vi } from 'vitest'
import { type Ref, nextTick, ref } from 'vue'
import { useConflictsStore } from '../../../src/renderer/src/features/merge/conflictsStore.js'
import { useMergeStore } from '../../../src/renderer/src/features/merge/mergeStore.js'
import { bindMergeKeys } from '../../../src/renderer/src/features/merge/useMergeKeys.js'
import { useMergePanes } from '../../../src/renderer/src/features/merge/useMergePanes.js'
import { useMergePaneSizes } from '../../../src/renderer/src/features/merge/useMergePaneSizes.js'
import { type Decoration, type FakeEditor, type Range, fakeEditor } from './fakeEditor'

type Fields = Readonly<Record<string, unknown>>
type Loose = (...given: readonly unknown[]) => unknown

// ── main, by meaning ─────────────────────────────────────────────────────────

export interface Row {
  readonly name: string
  readonly dir: string
  readonly tally: number
  readonly state: string
}

export interface Main {
  // Whether main writes the merged file.
  isSaved: boolean
  rows: Row[] | null
  // What answering a row whole comes to.
  taken: { isDone: boolean; isCurrent?: boolean; refusal?: string } | null
  // What opening a row shows, or null when it cannot be opened.
  opened: Fields | null
  readonly asked: [string, ...unknown[]][]
}

const world: { main: Main; kept: Map<string, string> } = {
  main: { isSaved: true, rows: [], taken: { isDone: true }, opened: null, asked: [] },
  kept: new Map()
}

const note = (name: string, ...given: unknown[]): void =>
  void world.main.asked.push([name, ...given])

function takenAnswer(): unknown {
  const taken = world.main.taken
  if (taken === null) return undefined
  return { ok: taken.isDone, ['wasCurrent']: taken.isCurrent === true, error: taken.refusal }
}

function installBridge(): void {
  const bridge = {
    ['writeMerged']: (text: unknown): Promise<Fields> => {
      note('save', text)
      return Promise.resolve({ ok: world.main.isSaved })
    },
    cancelMerge: (): Promise<Fields> => {
      note('cancel')
      return Promise.resolve({ ok: true })
    },
    ['conflictList']: (): Promise<unknown> => {
      note('rows')
      return Promise.resolve(world.main.rows)
    },
    takeConflictSide: (index: unknown, side: unknown): Promise<unknown> => {
      note('take', index, side)
      return Promise.resolve(takenAnswer())
    },
    openConflict: (index: unknown): Promise<Fields> => {
      note('open', index)
      const opened = world.main.opened
      return Promise.resolve(opened ? { ok: true, ...opened } : { ok: false, error: 'blocked' })
    },
    endMergeWalk: (): Promise<void> => {
      note('endWalk')
      return Promise.resolve()
    }
  }
  Object.assign(window, { api: bridge })
}

// What the window keeps between launches, as text under a name.
vi.mock('../../../src/renderer/src/persist.js', async (original) => ({
  ...(await original<object>()),
  ['loadPersisted']: (name: string): string | null => world.kept.get(name) ?? null,
  ['savePersisted']: (name: string, contents: string): void => void world.kept.set(name, contents)
}))

// ── the merge on screen ──────────────────────────────────────────────────────

export interface MergeState {
  readonly isOpen: boolean
  readonly fileName: string
  readonly position: number
  readonly total: number
  readonly oursName: string
  readonly theirsName: string
  // The editable middle pane, free of markers from the moment it opens.
  readonly merged: string
  readonly ours: string
  readonly theirs: string
  readonly ancestor: string | null
  readonly regionSpans: { line: number; count: number }[]
  readonly regions: { ours: string[]; theirs: string[]; isResolved: boolean }[]
  readonly error: string
  readonly hasMixedEndings: boolean
  readonly isSaved: boolean
  readonly at: number
  readonly remaining: number
  readonly canSave: boolean
  readonly isWalkShown: boolean
}

type LegacyMerge = ReturnType<typeof useMergeStore> & Record<string, unknown>

const regionOf = (region: Fields): MergeState['regions'][number] => ({
  ours: region['ours'] as string[],
  theirs: region['theirs'] as string[],
  isResolved: region['resolved'] === true
})

function walkOf(
  store: LegacyMerge
): Pick<MergeState, 'fileName' | 'position' | 'total'> &
  Pick<MergeState, 'oursName' | 'theirsName' | 'at'> {
  const {
    fileName,
    position,
    total,
    oursName,
    theirsName,
    at: index
  } = store as unknown as MergeState
  return { fileName, position, total, oursName, theirsName, at: index }
}

function mergeState(store: LegacyMerge): MergeState {
  return {
    ...walkOf(store),
    isOpen: store.open,
    merged: store.result,
    ours: store.ours,
    theirs: store.theirs,
    ancestor: store.base,
    regionSpans: [...(store.regionLines as { line: number; count: number }[])],
    regions: (store.regions as Fields[]).map(regionOf),
    error: store.error,
    hasMixedEndings: store.mixedEndings,
    isSaved: store.saved,
    remaining: store.remaining,
    canSave: store.canSave,
    isWalkShown: store.showsWalk
  }
}

export interface Merge {
  state(): MergeState
  // Main delivered a merge: the conflicted text, and the sides when git has them.
  begin(shown: Fields): void
  markResolved(index: number): void
  step(delta: number): void
  // Whether the file was written.
  isSaveDone(): Promise<boolean>
  close(): Promise<void>
  dismiss(): void
}

// ── the list of conflicted files ─────────────────────────────────────────────

export interface ConflictsState {
  readonly rows: Row[]
  readonly at: number
  readonly isOpen: boolean
  readonly isLive: boolean
  readonly isDismissed: boolean
  readonly isBusy: boolean
  readonly error: string
  readonly remaining: number
  readonly doneCount: number
  readonly isWalk: boolean
  readonly current: Row | null
}

type LegacyConflicts = ReturnType<typeof useConflictsStore> & Record<string, unknown>

function conflictsState(store: LegacyConflicts): ConflictsState {
  return {
    rows: (store.rows as Row[]).map((row) => ({ ...row })),
    at: store.at,
    isOpen: store.open,
    isLive: store.live,
    isDismissed: store.dismissed,
    isBusy: store.busy,
    error: store.error,
    remaining: store.remaining,
    doneCount: store.done,
    isWalk: store.isWalk,
    current: store.current
  }
}

export interface Conflicts {
  state(): ConflictsState
  begin(shown: unknown): void
  select(index: number): void
  // Offers the list unless the reader already put it away.
  reveal(): void
  // Asked for by name, so it comes back whatever was dismissed.
  show(): void
  hide(): void
  dismiss(): void
  end(): Promise<void>
  refresh(): Promise<void>
  // Whether the row answered was the one the view has open.
  isViewFileTaken(index: number, side: string): Promise<boolean>
  // What main shows for a row, or null when it cannot be opened.
  openedRow(index: number): Promise<Fields | null>
  markDone(index: number): void
}

// ── the three panes ──────────────────────────────────────────────────────────

export interface PaneRegion {
  readonly line: number
  readonly count: number
  readonly mark: 'open' | 'current' | 'done'
}

// How a pane draws what it marks: the class of each band or tint, the class
// of the strip beside it, and whether it is marked in the scrollbar.
export interface Drawn {
  readonly className: unknown
  readonly edge: unknown
  readonly isWholeLine: boolean
  readonly hasRulerMark: boolean
}

export interface PanesView {
  readonly texts: { ours: string; merged: string; theirs: string }
  readonly regions: PaneRegion[]
  readonly bands: {
    ours: { line: number; count: number }[]
    theirs: { line: number; count: number }[]
  }
  readonly tints: {
    ours: { line: number; from: number; to: number }[]
    theirs: { line: number; from: number; to: number }[]
  }
  readonly drawn: { ours: Drawn[]; merged: Drawn[]; theirs: Drawn[] }
  readonly takes: {
    ours: { index: number; top: number; isDim: boolean }[]
    theirs: { index: number; top: number; isDim: boolean }[]
  }
}

export interface Panes {
  view(): PanesView
  // What every pane's editor is made with, beyond its text.
  readonly editorOptions: Fields
  readonly editors: { ours: FakeEditor; merged: FakeEditor; theirs: FakeEditor }
  take(index: number, choice: string): void
  takeAll(choice: string): void
  reveal(index: number): void
  // What follows a change of the store settles before this resolves.
  untilSettled(): Promise<void>
  // The view goes away.
  detach(): Promise<void>
}

const markOf = (className: unknown): PaneRegion['mark'] => {
  if (className === 'merge-region resolved') return 'done'
  return className === 'merge-region current' ? 'current' : 'open'
}

const isPoint = ({ range }: Decoration): boolean =>
  range.startLineNumber === range.endLineNumber && range.startColumn === range.endColumn

const spanOf = (decoration: Decoration): { line: number; count: number } => ({
  line: decoration.range.startLineNumber,
  count: isPoint(decoration)
    ? 0
    : decoration.range.endLineNumber - decoration.range.startLineNumber + 1
})

const isBand = (decoration: Decoration): boolean => decoration.options['isWholeLine'] === true

function sideView(editor: FakeEditor): {
  bands: { line: number; count: number }[]
  tints: { line: number; from: number; to: number }[]
} {
  const placed = editor.decorations()
  return {
    bands: placed.filter(isBand).map((band) => ({
      line: band.range.startLineNumber,
      count: band.range.endLineNumber - band.range.startLineNumber + 1
    })),
    tints: placed
      .filter((decoration) => !isBand(decoration))
      .map(({ range }) => ({
        line: range.startLineNumber,
        from: range.startColumn,
        to: range.endColumn
      }))
  }
}

const takesOf = (side: readonly Fields[]): PanesView['takes']['ours'] =>
  side.map((button) => ({
    index: button['index'] as number,
    top: button['top'] as number,
    isDim: button['dim'] === true
  }))

// The fake under the names the legacy code calls an editor by. A line is
// revealed once it was centred, given the caret and focused.
function legacyEditor(fake: FakeEditor): object {
  const caret = { line: 0 }
  const model = {
    ['getEOL']: fake.eol,
    ['getLineCount']: fake.lineCount,
    ['getLineMaxColumn']: fake.lineEnd,
    ['getDecorationRange']: fake.rangeOf,
    ['getValueInRange']: fake.textIn
  }
  return {
    ['getModel']: (): object => model,
    ['getValue']: fake.text,
    ['setValue']: fake.setText,
    deltaDecorations: fake.decorate,
    ['executeEdits']: (...[, edits]: [string, { range: Range; text: string }[]]): void => {
      for (const edit of edits) fake.replace(edit.range, edit.text)
    },
    onDidScrollChange: fake.onScroll,
    onDidChangeModelContent: fake.onChange,
    ['getTopForLineNumber']: fake.topOf,
    ['getLayoutInfo']: (): object => ({ height: fake.height() }),
    ['getScrollTop']: fake.scrollTop,
    setScrollTop: fake.scrollTo,
    revealLineInCenter: (line: number): void => void Object.assign(caret, { line }),
    setPosition: (): void => undefined,
    focus: (): void => {
      fake.reveal(caret.line)
    },
    dispose: fake.dispose
  }
}

interface LegacyPanes {
  create(): void
  reveal(index: number): void
  take(index: number, choice: string): void
  takeAll(choice: string): void
  takes: Ref<Record<'ours' | 'theirs', Fields[]>>
}

const FULL_RULER_LANE = 7

function drawnBy(editor: FakeEditor): Drawn[] {
  return editor.decorations().map(({ options }) => {
    const ruler = options['overviewRuler'] as Fields | undefined
    const hasRulerMark = Boolean(ruler?.['color']) && ruler?.['position'] === FULL_RULER_LANE
    const edge = options['linesDecorationsClassName']
    return {
      className: options['className'],
      edge,
      isWholeLine: options['isWholeLine'] === true,
      hasRulerMark
    }
  })
}

function panesView(panes: LegacyPanes, editors: Panes['editors']): PanesView {
  const { ours, merged, theirs } = editors
  const regions = merged.decorations()
  return {
    texts: { ours: ours.text(), merged: merged.text(), theirs: theirs.text() },
    regions: regions.map((region) => ({
      ...spanOf(region),
      mark: markOf(region.options['className'])
    })),
    bands: { ours: sideView(ours).bands, theirs: sideView(theirs).bands },
    tints: { ours: sideView(ours).tints, theirs: sideView(theirs).tints },
    drawn: { ours: drawnBy(ours), merged: drawnBy(merged), theirs: drawnBy(theirs) },
    takes: { ours: takesOf(panes.takes.value.ours), theirs: takesOf(panes.takes.value.theirs) }
  }
}

// The options the three editors share: everything but their text, whether
// they can be typed in, and the theme's own name.
const OWN_OPTIONS = ['value', 'readOnly', 'theme']

function sharedOptions(asked: readonly Fields[]): Fields {
  const [first = {}] = asked
  return Object.fromEntries(Object.entries(first).filter(([name]) => !OWN_OPTIONS.includes(name)))
}

function openPanes(merge: LegacyMerge): Panes {
  const made: FakeEditor[] = []
  const asked: Fields[] = []
  const create = (...[, options]: [unknown, Fields]): object => {
    asked.push(options)
    const fake = fakeEditor(String(options['value']), options['readOnly'] === true)
    made.push(fake)
    return legacyEditor(fake)
  }
  vi.spyOn(monaco.editor, 'create').mockImplementation(
    create as unknown as typeof monaco.editor.create
  )
  const element = document.createElement('div')
  const containers = {
    ours: ref<unknown>(element),
    ['result']: ref<unknown>(element),
    theirs: ref<unknown>(element)
  }
  const panes = (useMergePanes as Loose)(containers, merge) as LegacyPanes
  panes.create()
  const [ours, merged, theirs] = made
  if (!ours || !merged || !theirs) throw new Error('three editors were not made')
  const editors = { ours, merged, theirs }
  return {
    editors,
    editorOptions: sharedOptions(asked),
    view: () => panesView(panes, editors),
    take: (index, choice): void => {
      panes.take(index, choice)
    },
    takeAll: (choice): void => {
      panes.takeAll(choice)
    },
    reveal: (index): void => {
      panes.reveal(index)
    },
    untilSettled: () => nextTick(),
    detach: async (): Promise<void> => {
      containers.result.value = null
      await nextTick()
    }
  }
}

// ── the window ───────────────────────────────────────────────────────────────

export interface Window {
  readonly merge: Merge
  readonly conflicts: Conflicts
  readonly main: Main
  // Opens the three panes on the merge that is on screen.
  openPanes(): Panes
}

// A fresh window: no merge on screen, no walk, main answering as it does when
// all is well.
function mergeOver(merge: LegacyMerge): Merge {
  const run = (name: string, ...given: unknown[]): unknown => (merge[name] as Loose)(...given)
  return {
    state: () => mergeState(merge),
    begin: (shown): void => void run('begin', shown),
    markResolved: (index): void => void run('markResolved', index),
    step: (delta): void => void run('step', delta),
    isSaveDone: () => run('save') as Promise<boolean>,
    close: () => run('close') as Promise<void>,
    dismiss: (): void => void run('dismiss')
  }
}

function conflictsOver(conflicts: LegacyConflicts): Conflicts {
  const run = (name: string, ...given: unknown[]): unknown => (conflicts[name] as Loose)(...given)
  return {
    state: () => conflictsState(conflicts),
    begin: (shown): void => void run('begin', shown),
    select: (index): void => void run('select', index),
    reveal: (): void => void run('reveal'),
    show: (): void => void run('show'),
    hide: (): void => void run('hide'),
    dismiss: (): void => void run('dismiss'),
    end: () => run('end') as Promise<void>,
    refresh: () => run('refresh') as Promise<void>,
    isViewFileTaken: (index, side) => run('take', index, side) as Promise<boolean>,
    openedRow: (index) => run('payloadAt', index) as Promise<Fields | null>,
    markDone: (index): void => void run('markDone', index)
  }
}

// A fresh window: no merge on screen, no walk, main answering as it does when
// all is well.
export function openWindow(): Window {
  world.main = { isSaved: true, rows: [], taken: { isDone: true }, opened: null, asked: [] }
  installBridge()
  setActivePinia(createPinia())
  const merge = useMergeStore() as LegacyMerge
  return {
    main: world.main,
    merge: mergeOver(merge),
    conflicts: conflictsOver(useConflictsStore() as LegacyConflicts),
    openPanes: () => openPanes(merge)
  }
}

// ── the key that steps, bound to the window ──────────────────────────────────

// Binds the stepping key; answers what unbinds it.
export function boundKeys(step: (delta: number) => void): () => void {
  return bindMergeKeys(step)
}

// ── the panes' widths ────────────────────────────────────────────────────────

export interface Sizes {
  columns(): string
  isResizing(): boolean
  // A grip is pressed at a place across a row of some width.
  press(edge: 'ours' | 'merged', clientX: number, rowWidth: number): void
  // What was kept for the next launch, as the two fractions.
  kept(): { ours: number; merged: number } | null
}

function keptSplit(): { ours: number; merged: number } | null {
  const text = world.kept.get('mergePanes')
  if (text === undefined) return null
  const kept = JSON.parse(text) as Fields
  return { ours: kept['ours'] as number, merged: kept['result'] as number }
}

// What was kept, in the words the legacy code keeps it in.
export function openSizes(kept?: string): Sizes {
  world.kept = new Map(
    kept === undefined ? [] : [['mergePanes', kept.replace('"merged"', '"result"')]]
  )
  const sizes = useMergePaneSizes() as {
    columns: Ref<string>
    resizing: Ref<boolean>
    start(edge: string, event: object): void
  }
  return {
    columns: () => sizes.columns.value,
    isResizing: () => sizes.resizing.value,
    press: (edge, clientX, rowWidth): void => {
      const grip = { parentElement: { clientWidth: rowWidth } }
      const pressed = { clientX, currentTarget: grip, preventDefault: (): void => undefined }
      sizes.start(edge === 'merged' ? 'result' : edge, pressed)
    },
    kept: keptSplit
  }
}
