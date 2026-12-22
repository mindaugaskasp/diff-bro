import {
  type ComputedRef,
  type Ref,
  type ShallowRef,
  computed,
  onBeforeUnmount,
  ref,
  shallowRef,
  watch
} from 'vue'
import { buildRowPlan } from '../../Domain/RowPlan/buildRowPlan'
import { lineSpanOf } from '../../Domain/RowPlan/lineSpanOf'
import type { RowPlan } from '../../Domain/RowPlan/RowPlan'
import { rowsIn } from '../../Domain/RowPlan/rowsIn'
import type { RowWindow } from '../../../../Shared/Kernel/rowWindow'
import { STREAM_ROW_HEIGHT } from '../../Domain/RowPlan/streamRowHeight'
import { zoomedPx } from '../../../../Shared/Kernel/zoomedPx'
import type { StreamClient } from '../../Contract/StreamClient'
import type { SideName } from '../ComparisonStore/ComparisonState'
import { type LineCache, createLineCache } from './createLineCache'
import type { StreamedDiffPorts } from './StreamedDiffPorts'
import { useVirtualRows } from '../../../../Shared/Ui/Row/useVirtualRows'
import type { StreamRow } from '../../Domain/RowPlan/StreamRow'
import type { LoadedSide } from '../ComparisonStore/LoadedSide'

// Main refuses a wider request rather than clamping it: see maxWindowRows.
const MAX_REQUEST_ROWS = 400
const SIDES = ['left', 'right'] as const

type Opened = Extract<Awaited<ReturnType<StreamClient['openStream']>>, { ok: true }>['value']

// What main said of the two files, without the session or its alignment.
export type StreamSummary = Omit<Opened, 'token' | 'runs'>

interface StreamedRow extends StreamRow {
  // Null where the side has no line in the row.
  readonly leftText: string | null
  readonly rightText: string | null
}

export interface StreamedDiff {
  readonly window: ComputedRef<RowWindow>
  readonly rowHeight: ComputedRef<number>
  readonly rows: ComputedRef<StreamedRow[]>
  readonly total: ComputedRef<number>
  readonly summary: Ref<StreamSummary | null>
  readonly error: Ref<string | null>
  readonly isLoading: Ref<boolean>
}

interface Session {
  readonly plan: ShallowRef<RowPlan>
  readonly summary: Ref<StreamSummary | null>
  readonly error: Ref<string | null>
  readonly isLoading: Ref<boolean>
  readonly token: Ref<string | null>
  // Counts the opens, so a slow index for a pair the person has moved on
  // from cannot land.
  readonly opens: Ref<number>
  readonly cache: LineCache
}

const newSession = (): Session => ({
  plan: shallowRef(buildRowPlan([])),
  summary: ref(null),
  error: ref(null),
  isLoading: ref(true),
  token: ref(null),
  opens: ref(0),
  cache: createLineCache()
})

interface Span {
  readonly side: SideName
  readonly from: number
  readonly to: number
}

// Lines read for a session that has since been replaced are another
// file's, and are dropped.
async function readSpan(
  ...[session, streams, span]: [Session, StreamClient, Span & { readonly token: string }]
): Promise<void> {
  const { token, side } = span
  for (let from = span.from; from < span.to; from += MAX_REQUEST_ROWS) {
    const until = Math.min(span.to, from + MAX_REQUEST_ROWS)
    if (session.cache.isHolding(side, from, until)) continue
    const read = await streams.streamedLines({ token, side, from, to: until })
    if (read.ok && session.token.value === token) session.cache.keep(side, from, read.value)
  }
}

async function fillWindow(
  ...[session, ports, view]: [Session, StreamedDiffPorts, RowWindow]
): Promise<void> {
  const token = session.token.value
  if (token === null) return
  const visible = rowsIn(session.plan.value, view.start, view.end)
  for (const side of SIDES) {
    const span = lineSpanOf(visible, side)
    if (span) await readSpan(session, ports.streams, { ...span, side, token })
  }
  // The rows on screen now hold their text: a picture waits for this.
  ports.comparison().markDrawn()
}

function closeSession(session: Session, streams: StreamClient): void {
  const { token } = session
  if (token.value !== null) void streams.closeStream({ token: token.value })
  token.value = null
}

function emptySession(session: Session): void {
  const { cache, plan, summary, error } = session
  cache.clear()
  plan.value = buildRowPlan([])
  summary.value = null
  error.value = null
}

function landOpened(session: Session, ports: StreamedDiffPorts, opened: Opened): void {
  const { token, runs, ...told } = opened
  const { token: held, plan, summary } = session
  held.value = token
  plan.value = buildRowPlan(runs)
  summary.value = told
  // The toolbar's counts come from the editor for an ordinary comparison;
  // nothing else gives them here.
  ports.comparison().showStats({ additions: told.additions, deletions: told.deletions })
}

const pathOf = (side: LoadedSide | null): string => side?.path ?? ''

// The files loaded, and not what a viewer compares: a comparison is
// streamed as soon as one side is too large, and the other side's text
// carries no path.
function pathsOf(ports: StreamedDiffPorts): { leftPath: string; rightPath: string } | null {
  const { left, right } = ports.comparison()
  const [leftPath, rightPath] = [pathOf(left), pathOf(right)]
  return leftPath === '' || rightPath === '' ? null : { leftPath, rightPath }
}

// Opens the pair now loaded, in place of the one before.
async function openPair(session: Session, ports: StreamedDiffPorts): Promise<void> {
  const { opens, isLoading, error } = session
  opens.value += 1
  const mine = opens.value
  closeSession(session, ports.streams)
  emptySession(session)
  const paths = pathsOf(ports)
  isLoading.value = paths !== null
  if (!paths) return
  const opened = await ports.streams.openStream(paths)
  if (mine !== opens.value) return
  isLoading.value = false
  if (opened.ok) landOpened(session, ports, opened.value)
  else error.value = opened.error
}

function textRows(session: Session, view: RowWindow): StreamedRow[] {
  const { cache } = session
  return rowsIn(session.plan.value, view.start, view.end).map((row) => ({
    ...row,
    leftText: row.leftLine === null ? null : cache.textAt('left', row.leftLine),
    rightText: row.rightLine === null ? null : cache.textAt('right', row.rightLine)
  }))
}

// A streamed comparison: a session opened in main, its alignment, and the
// text of the rows in view kept read. The row height is zoomed like every
// other comparison, and it is what the window measures by.
export function useStreamedDiff(
  element: Ref<Element | null>,
  ports: StreamedDiffPorts
): StreamedDiff {
  const session = newSession()
  const total = computed(() => session.plan.value.total)
  const rowHeight = computed(() => zoomedPx(STREAM_ROW_HEIGHT, ports.zoom()))
  const view = useVirtualRows(element, total, rowHeight)
  // One fill at a time: the second finds what the first read.
  let filling = Promise.resolve()
  const fill = async (): Promise<void> => {
    filling = filling
      .then(async () => fillWindow(session, ports, view.value))
      .catch(() => undefined)
    return filling
  }
  watch(view, fill)
  watch(
    () => pathsOf(ports),
    async () => openPair(session, ports).then(fill),
    { immediate: true }
  )
  onBeforeUnmount(() => {
    closeSession(session, ports.streams)
  })
  const rows = computed(() => textRows(session, view.value))
  const { summary, error, isLoading } = session
  return { window: view, rowHeight, rows, total, summary, error, isLoading }
}
