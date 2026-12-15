// The one file that knows where the window's side of a merge lives: the two
// stores, the three panes over their editors, the key that steps through the
// regions and the panes' widths. The suites beside it are frozen through the
// conversion; only these bindings move.
//
// Main is a script that answers by meaning, and the editors are fakes.
import { createPinia, setActivePinia } from 'pinia'
import { nextTick, ref } from 'vue'
import { MERGE_EDITOR_OPTIONS } from '../../../src/App/RendererProcess/Merge/mergeEditorOptions'
import type { MergeClient } from '../../../src/Modules/Merge/Contract/MergeClient'
import { bindMergeKeys } from '../../../src/Modules/Merge/Renderer/bindMergeKeys'
import type { ConflictsStore } from '../../../src/Modules/Merge/Renderer/ConflictsStore'
import { createConflictsStore } from '../../../src/Modules/Merge/Renderer/createConflictsStore'
import { createMergeStore } from '../../../src/Modules/Merge/Renderer/createMergeStore'
import type { MergeShown, MergeStore } from '../../../src/Modules/Merge/Renderer/MergeStore'
import { type MergePanes, useMergePanes } from '../../../src/Modules/Merge/Renderer/useMergePanes'
import { useMergePaneSizes } from '../../../src/Modules/Merge/Renderer/useMergePaneSizes'
import type { Workbench } from '../../../src/Modules/Merge/Renderer/Workbench'
import { err } from '../../../src/Shared/Kernel/err'
import { ok } from '../../../src/Shared/Kernel/ok'
import { type Decoration, type FakeEditor, fakeEditor } from './fakeEditor'

type Fields = Readonly<Record<string, unknown>>

// ── main, by meaning ─────────────────────────────────────────────────────────

interface Row {
  readonly name: string
  readonly dir: string
  readonly tally: number
  readonly state: string
}

interface Main {
  // Whether main writes the merged file.
  isSaved: boolean
  rows: Row[] | null
  // What answering a row whole comes to.
  taken: { isDone: boolean; isCurrent?: boolean; refusal?: string } | null
  // What opening a row shows, or null when it cannot be opened.
  opened: Fields | null
  readonly asked: [string, ...unknown[]][]
}

const world: { main: Main; kept: Map<string, unknown> } = {
  main: { isSaved: true, rows: [], taken: { isDone: true }, opened: null, asked: [] },
  kept: new Map()
}

const note = (name: string, ...given: unknown[]): void =>
  void world.main.asked.push([name, ...given])

function takenAnswer(): unknown {
  const taken = world.main.taken
  if (taken === null) return err('failed')
  return taken.isDone ? ok({ isCurrent: taken.isCurrent === true }) : err(taken.refusal ?? 'failed')
}

// Main's channels, answering from the script.
const client = {
  saveMerge: (request: Fields): Promise<unknown> => {
    note('save', request['text'])
    return Promise.resolve(world.main.isSaved ? ok({ path: null }) : err('write-failed'))
  },
  cancelMerge: (): Promise<unknown> => {
    note('cancel')
    return Promise.resolve(ok({}))
  },
  conflictRows: (): Promise<unknown> => {
    note('rows')
    return Promise.resolve(world.main.rows ? ok(world.main.rows) : err('failed'))
  },
  takeConflictSide: (request: Fields): Promise<unknown> => {
    note('take', request['index'], request['side'])
    return Promise.resolve(takenAnswer())
  },
  openConflict: (request: Fields): Promise<unknown> => {
    note('open', request['index'])
    return Promise.resolve(world.main.opened ? ok(world.main.opened) : err('blocked'))
  },
  endMergeWalk: (): Promise<unknown> => {
    note('endWalk')
    return Promise.resolve(ok({}))
  }
} as unknown as MergeClient

// ── the merge on screen ──────────────────────────────────────────────────────

interface MergeState {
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

function mergeState(store: MergeStore): MergeState {
  const { fileName, position, total, oursName, theirsName, at: index } = store
  return {
    fileName,
    position,
    total,
    oursName,
    theirsName,
    at: index,
    isOpen: store.isOpen,
    merged: store.merged,
    ours: store.ours,
    theirs: store.theirs,
    ancestor: store.ancestor,
    regionSpans: store.regionSpans.map((span) => ({ ...span })),
    regions: store.regions.map((region) => ({
      ours: [...region.ours],
      theirs: [...region.theirs],
      isResolved: region.isResolved
    })),
    error: store.error,
    hasMixedEndings: store.hasMixedEndings,
    isSaved: store.isSaved,
    remaining: store.remaining(),
    canSave: store.canSave(),
    isWalkShown: store.isWalkShown()
  }
}

interface Merge {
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

interface ConflictsState {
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

function conflictsState(store: ConflictsStore): ConflictsState {
  return {
    rows: store.rows.map((row) => ({ ...row })),
    at: store.at,
    isOpen: store.isOpen,
    isLive: store.isLive,
    isDismissed: store.isDismissed,
    isBusy: store.isBusy,
    error: store.error,
    remaining: store.remaining(),
    doneCount: store.doneCount(),
    isWalk: store.isWalk(),
    current: store.current()
  }
}

interface Conflicts {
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

interface PaneRegion {
  readonly line: number
  readonly count: number
  readonly mark: 'open' | 'current' | 'done'
}

// How a pane draws what it marks: the class of each band or tint, the class
// of the strip beside it, and whether it is marked in the scrollbar.
interface Drawn {
  readonly className: unknown
  readonly edge: unknown
  readonly isWholeLine: boolean
  readonly hasRulerMark: boolean
}

interface PanesView {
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

function drawnBy(editor: FakeEditor): Drawn[] {
  return editor.decorations().map(({ options }) => ({
    className: options['className'],
    edge: options['edgeClassName'],
    isWholeLine: options['isWholeLine'] === true,
    hasRulerMark: Boolean(options['rulerColor'])
  }))
}

function panesView(panes: MergePanes, editors: Panes['editors']): PanesView {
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
    takes: { ours: [...panes.takes.value.ours], theirs: [...panes.takes.value.theirs] }
  }
}

function openPanes(merge: MergeStore): Panes {
  const made: FakeEditor[] = []
  const workbench = {
    createEditor: (...[, text, isReadOnly]: [HTMLElement, string, boolean]): FakeEditor => {
      const fake = fakeEditor(text, isReadOnly)
      made.push(fake)
      return fake
    },
    theme: (): unknown => 'light',
    applyTheme: (): void => undefined
  } as unknown as Workbench
  const element = document.createElement('div')
  const containers = {
    ours: ref<HTMLElement | null>(element),
    merged: ref<HTMLElement | null>(element),
    theirs: ref<HTMLElement | null>(element)
  }
  const panes = useMergePanes(containers, merge, workbench)
  panes.create()
  const [ours, merged, theirs] = made
  if (!ours || !merged || !theirs) throw new Error('three editors were not made')
  const editors = { ours, merged, theirs }
  return {
    editors,
    editorOptions: MERGE_EDITOR_OPTIONS,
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
      containers.merged.value = null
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

function mergeOver(merge: MergeStore): Merge {
  return {
    state: () => mergeState(merge),
    begin: (shown): void => {
      merge.begin(shown as unknown as MergeShown)
    },
    markResolved: (index): void => {
      merge.markResolved(index)
    },
    step: (delta): void => {
      merge.step(delta)
    },
    isSaveDone: async (): Promise<boolean> => {
      if (!merge.canSave()) return false
      await merge.save()
      return merge.error === ''
    },
    close: () => merge.close(),
    dismiss: (): void => {
      merge.dismiss()
    }
  }
}

function conflictsOver(conflicts: ConflictsStore): Conflicts {
  return {
    state: () => conflictsState(conflicts),
    begin: (shown): void => {
      conflicts.begin(shown)
    },
    select: (index): void => {
      conflicts.select(index)
    },
    reveal: (): void => {
      conflicts.reveal()
    },
    show: (): void => {
      conflicts.show()
    },
    hide: (): void => {
      conflicts.hide()
    },
    dismiss: (): void => {
      conflicts.dismiss()
    },
    end: () => conflicts.end(),
    refresh: () => conflicts.refresh(),
    isViewFileTaken: async (index, side): Promise<boolean> => {
      await conflicts.take(index, side)
      return conflicts.isViewFileAnswered
    },
    openedRow: (index) => conflicts.openRow(index),
    markDone: (index): void => {
      conflicts.markDone(index)
    }
  }
}

// A fresh window: no merge on screen, no walk, main answering as it does when
// all is well.
export function openWindow(): Window {
  world.main = { isSaved: true, rows: [], taken: { isDone: true }, opened: null, asked: [] }
  setActivePinia(createPinia())
  const merge = createMergeStore({ client })()
  return {
    main: world.main,
    merge: mergeOver(merge),
    conflicts: conflictsOver(createConflictsStore({ client })()),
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
  const kept = world.kept.get('mergePanes') as Fields | undefined
  if (kept === undefined) return null
  return { ours: kept['ours'] as number, merged: kept['result'] as number }
}

// Text that does not parse is nothing kept.
function parsedOrNull(text: string): unknown {
  try {
    return JSON.parse(text) as unknown
  } catch {
    return null
  }
}

const persistence = {
  restore: (name: string): unknown => world.kept.get(name) ?? null,
  persist: (name: string, state: unknown): void => void world.kept.set(name, state)
}

// What was kept is given in the suite's words and held in the words it is
// kept in.
export function openSizes(kept?: string): Sizes {
  const held = kept === undefined ? null : parsedOrNull(kept.replace('"merged"', '"result"'))
  world.kept = new Map(held === null ? [] : [['mergePanes', held]])
  const sizes = useMergePaneSizes(persistence)
  return {
    columns: () => sizes.columns.value,
    isResizing: () => sizes.isResizing.value,
    press: (edge, clientX, rowWidth): void => {
      const grip = { parentElement: { clientWidth: rowWidth } }
      sizes.start(edge, { clientX, currentTarget: grip, preventDefault: (): void => undefined })
    },
    kept: keptSplit
  }
}
