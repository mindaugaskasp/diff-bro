import { describe, expect, it } from 'vitest'
import {
  type Drag,
  OVERSCAN,
  PREVIEW_H,
  PREVIEW_MIN,
  ROW_HEIGHTS,
  STREAMED_LIMITS,
  ZOOM_DEFAULT,
  ZOOM_STEPS,
  buildRowPlan,
  canZoom,
  centeredRect,
  changeRows,
  clampPreviewHeight,
  contentStats,
  diffLineStats,
  lineSpanOf,
  naturalWidthOf,
  resizeRect,
  rowWindow,
  rowsIn,
  runIndexAt,
  runStartRow,
  steppedZoom,
  storedPreviewHeight,
  zoomLabel,
  zoomedPx
} from './viewSubject'

// Three same lines, then two lines facing five, then two same lines.
const RUNS = [1, 0, 3, 0, 3, 0, 3, 2, 3, 5, 1, 5, 2, 8, 2]
const PLAN = buildRowPlan(RUNS)

const lineMark = (line: number | null): string => line?.toString() ?? '-'

const rowMarks = (plan: ReturnType<typeof buildRowPlan>, from: number, until: number): string[] =>
  rowsIn(plan, from, until).map(
    (row) => `${row.status} ${lineMark(row.leftLine)}|${lineMark(row.rightLine)}`
  )

const DRAG: Drag = {
  rect: { left: 100, top: 100, width: 400, height: 300 },
  corner: 'se',
  deltaX: 0,
  deltaY: 0,
  min: { width: 200, height: 150 },
  bounds: { minX: 0, minY: 0, maxX: 1000, maxY: 800 }
}

const rectAfter = (corner: Drag['corner'], deltaX: number, deltaY: number): number[] => {
  const rect = resizeRect({ ...DRAG, corner, deltaX, deltaY })
  return [rect.left, rect.top, rect.width, rect.height]
}

const changeOf = (
  original: [number, number],
  modified: [number, number]
): Parameters<typeof diffLineStats>[0] => [
  {
    originalStartLineNumber: original[0],
    originalEndLineNumber: original[1],
    modifiedStartLineNumber: modified[0],
    modifiedEndLineNumber: modified[1]
  }
]

describe('the rows of a streamed comparison', () => {
  it('are indexed by where each run begins: a changed run is as tall as its taller side', () => {
    expect([...PLAN.starts]).toEqual([0, 3, 8, 10])
    expect(PLAN).toMatchObject({ total: 10, count: 3 })
    expect(PLAN.runs).toBeInstanceOf(Int32Array)
    expect([...PLAN.runs]).toEqual(RUNS)
    expect([...buildRowPlan([0, 0, 4, 0, 1]).starts]).toEqual([0, 4])
  })

  it('keep runs already packed as they are, and read no runs or a ragged tail as none', () => {
    const packed = Int32Array.from(RUNS)
    expect(buildRowPlan(packed).runs).toBe(packed)
    expect(buildRowPlan(null)).toMatchObject({ total: 0, count: 0 })
    expect(buildRowPlan([1, 0, 3, 0, 3, 9, 9])).toMatchObject({ total: 3, count: 1 })
  })

  it('find the run a row is in, and none outside the comparison', () => {
    expect([0, 2, 3, 7, 8, 9].map((row) => runIndexAt(PLAN, row))).toEqual([0, 0, 1, 1, 2, 2])
    expect([10, -1, Number.NaN].map((row) => runIndexAt(PLAN, row))).toEqual([-1, -1, -1])
    expect(runIndexAt(buildRowPlan([]), 0)).toBe(-1)
  })

  it('resolve to the line of each side and what the row is', () => {
    expect(rowMarks(PLAN, 2, 9)).toEqual([
      'same 2|2',
      'chg 3|3',
      'chg 4|4',
      'ins -|5',
      'ins -|6',
      'ins -|7',
      'same 5|8'
    ])
    expect(rowMarks(buildRowPlan([0, 0, 3, 0, 1]), 0, 3)).toEqual(['chg 0|0', 'del 1|-', 'del 2|-'])
    expect(rowsIn(PLAN, 0, 1)).toEqual([{ status: 'same', leftLine: 0, rightLine: 0 }])
  })

  it('are cut to the comparison, and none for an empty range', () => {
    expect(rowMarks(PLAN, -5, 100)).toHaveLength(10)
    expect(rowMarks(PLAN, 9, 100)).toEqual(['same 6|9'])
    expect(rowsIn(PLAN, 4, 4)).toEqual([])
    expect(rowsIn(PLAN, 6, 2)).toEqual([])
    expect(rowsIn(PLAN, 10, 12)).toEqual([])
  })

  it('say which lines a side needs to fill them, or that it needs none', () => {
    const rows = rowsIn(PLAN, 3, 8)
    expect(lineSpanOf(rows, 'left')).toEqual({ from: 3, to: 5 })
    expect(lineSpanOf(rows, 'right')).toEqual({ from: 3, to: 8 })
    expect(lineSpanOf(rowsIn(PLAN, 5, 8), 'left')).toBeNull()
    expect(lineSpanOf(rowsIn(PLAN, 0, 1), 'left')).toEqual({ from: 0, to: 1 })
    expect(lineSpanOf([], 'right')).toBeNull()
  })

  it('know where each run and each changed block begins, up to five thousand of them', () => {
    expect([0, 1, 2, 3].map((index) => runStartRow(PLAN, index))).toEqual([0, 3, 8, 10])
    expect(runStartRow(PLAN, 99)).toBe(0)
    expect(changeRows(PLAN)).toEqual([3])
    const busy = buildRowPlan([0, 0, 1, 0, 1, 1, 1, 1, 1, 1, 0, 2, 1, 2, 1, 0, 3, 2, 3, 0])
    expect(changeRows(busy)).toEqual([0, 2, 3])
    expect(changeRows(busy, 2)).toEqual([0, 2])
    expect(changeRows(busy, 0)).toEqual([])
    const many = buildRowPlan(
      Array.from({ length: 5001 }, (_unused, line) => [0, line, 1, line, 1]).flat()
    )
    expect(changeRows(many)).toHaveLength(5000)
  })

  it('name why a streamed comparison cannot be saved, shared, copied or exported', () => {
    expect(STREAMED_LIMITS).toEqual({
      save: 'diffNotices.tooLargeToSaveA',
      share: 'diffNotices.tooLargeToShareA',
      copy: 'diffNotices.tooLargeToCopyAs',
      exportHtml: 'diffNotices.tooLargeToExportAn'
    })
  })
})

describe('the window of a long list', () => {
  const measured = { total: 1000, rowHeight: 20, scrollTop: 400, viewportHeight: 200 }

  it('is the rows in view and eight more beyond each edge, with the rest as padding', () => {
    expect([ROW_HEIGHTS, OVERSCAN]).toEqual([{ structure: 22, grid: 24, stream: 18 }, 8])
    expect(rowWindow(measured)).toEqual({ start: 12, end: 38, padTop: 240, padBottom: 19_240 })
    expect(rowWindow({ ...measured, overscan: 0 })).toEqual({
      start: 20,
      end: 30,
      padTop: 400,
      padBottom: 19_400
    })
    expect(rowWindow({ ...measured, viewportHeight: 205, overscan: 0 }).end).toBe(31)
    expect(rowWindow({ ...measured, scrollTop: 0 })).toMatchObject({ start: 0, end: 26, padTop: 0 })
  })

  it('holds a scroll position inside the list', () => {
    const short = { ...measured, total: 100 }
    expect(rowWindow({ ...short, scrollTop: 1e9 })).toEqual({
      start: 92,
      end: 100,
      padTop: 1840,
      padBottom: 0
    })
    expect(rowWindow({ ...short, scrollTop: -50 }).start).toBe(0)
    expect(rowWindow({ ...short, scrollTop: Number.NaN }).start).toBe(0)
  })

  it('is sixty rows at most before there is anything to measure', () => {
    expect(rowWindow({ ...measured, total: 100, viewportHeight: 0 })).toEqual({
      start: 0,
      end: 60,
      padTop: 0,
      padBottom: 800
    })
    expect(rowWindow({ ...measured, total: 10, viewportHeight: Number.NaN })).toEqual({
      start: 0,
      end: 10,
      padTop: 0,
      padBottom: 0
    })
  })

  it('is every row, unpadded, with no row height, and nothing for no rows', () => {
    expect(rowWindow({ ...measured, total: 7, rowHeight: 0 })).toEqual({
      start: 0,
      end: 7,
      padTop: 0,
      padBottom: 0
    })
    for (const total of [0, -3, Number.NaN]) {
      expect(rowWindow({ ...measured, total })).toEqual({
        start: 0,
        end: 0,
        padTop: 0,
        padBottom: 0
      })
    }
    expect(rowWindow({ ...measured, total: 10.7, viewportHeight: 0 }).end).toBe(10)
  })
})

describe('the counts on the toolbar', () => {
  it('are not known until the editor has compared, and zero for no change', () => {
    expect(diffLineStats(null)).toBeNull()
    expect(diffLineStats(undefined)).toBeNull()
    expect(diffLineStats([])).toEqual({ additions: 0, deletions: 0 })
  })

  it('count the lines of each side of every block, a side ending at 0 having none', () => {
    expect(diffLineStats(changeOf([1, 2], [1, 3]))).toEqual({ additions: 3, deletions: 2 })
    expect(diffLineStats(changeOf([5, 0], [6, 7]))).toEqual({ additions: 2, deletions: 0 })
    expect(diffLineStats(changeOf([4, 4], [3, 0]))).toEqual({ additions: 0, deletions: 1 })
    const both = [...(changeOf([1, 1], [1, 1]) ?? []), ...(changeOf([9, 0], [9, 9]) ?? [])]
    expect(diffLineStats(both)).toEqual({ additions: 2, deletions: 1 })
  })

  it('count a text as lines and characters: no text is one empty line', () => {
    expect(contentStats('')).toEqual({ lines: 1, characters: 0 })
    expect(contentStats()).toEqual({ lines: 1, characters: 0 })
    expect(contentStats('a\nb')).toEqual({ lines: 2, characters: 3 })
    expect(contentStats('a\r\nb\rc')).toEqual({ lines: 3, characters: 6 })
    expect(contentStats('👍')).toEqual({ lines: 1, characters: 1 })
  })
})

describe('zoom', () => {
  it('steps along a ladder of levels and stops at its ends', () => {
    expect(ZOOM_STEPS).toEqual([0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3])
    expect(ZOOM_DEFAULT).toBe(1)
    expect([steppedZoom(1, 1), steppedZoom(1, -1), steppedZoom(1, 5), steppedZoom(1, -5)]).toEqual([
      1.1, 0.9, 1.1, 0.9
    ])
    expect([steppedZoom(3, 1), steppedZoom(0.8, -1)]).toEqual([3, 0.8])
  })

  it('resets on no direction, and takes an unknown level for the nearest rung', () => {
    expect(steppedZoom(2.5, 0)).toBe(1)
    expect(steppedZoom(1.2, 1)).toBe(1.5)
    expect(steppedZoom(1.2, -1)).toBe(1.1)
    expect(steppedZoom(99, -1)).toBe(2.5)
    expect(steppedZoom(0, 1)).toBe(0.9)
  })

  it('knows whether a step would change anything', () => {
    expect([canZoom(3, 1), canZoom(3, -1), canZoom(0.8, -1), canZoom(1, 0), canZoom(2, 0)]).toEqual(
      [false, true, false, false, true]
    )
  })

  it('turns a size into whole pixels at a level, and a level into a percentage', () => {
    expect([zoomedPx(13, 1), zoomedPx(13, 1.1), zoomedPx(13, 1.5), zoomedPx(18, 0.8)]).toEqual([
      13, 14, 20, 14
    ])
    expect([zoomLabel(1), zoomLabel(1.25), zoomLabel(0.8), zoomLabel(1.1)]).toEqual([
      '100%',
      '125%',
      '80%',
      '110%'
    ])
  })
})

describe('the preview under the editor', () => {
  it('is 324 high unless asked, never under 120, and leaves the editor three tenths of the column', () => {
    expect([PREVIEW_H, PREVIEW_MIN]).toEqual([324, 120])
    expect(clampPreviewHeight(200, 1000)).toBe(200)
    expect(clampPreviewHeight(50, 1000)).toBe(120)
    expect(clampPreviewHeight(900, 1000)).toBe(700)
    expect(clampPreviewHeight(900, 1001)).toBe(700)
    expect(clampPreviewHeight(300, 100)).toBe(120)
    expect(clampPreviewHeight(5000, Infinity)).toBe(5000)
  })

  it('rounds what is asked, and falls back for what is no number', () => {
    expect(clampPreviewHeight('250.6', 1000)).toBe(251)
    for (const odd of ['x', Number.NaN, undefined, Infinity])
      expect(clampPreviewHeight(odd, 1000)).toBe(324)
  })

  it('reads the height kept from last time, whatever was stored', () => {
    expect(storedPreviewHeight('{"height":300}')).toBe(300)
    expect(storedPreviewHeight('{"height":10}')).toBe(120)
    expect(storedPreviewHeight('{"height":99999}')).toBe(99_999)
    for (const odd of [null, '{}', 'null', 'garbage', '{"height":"x"}'])
      expect(storedPreviewHeight(odd)).toBe(324)
  })
})

describe('the diagram panel', () => {
  it('grows from the corner dragged, the opposite corner staying where it is', () => {
    expect(rectAfter('se', 50, 20)).toEqual([100, 100, 450, 320])
    expect(rectAfter('nw', -50, -30)).toEqual([50, 70, 450, 330])
    expect(rectAfter('ne', 50, -30)).toEqual([100, 70, 450, 330])
    expect(rectAfter('sw', -50, 20)).toEqual([50, 100, 450, 320])
  })

  it('stops at its smallest size and at the edges it may reach', () => {
    expect(rectAfter('se', 9999, 9999)).toEqual([100, 100, 900, 700])
    expect(rectAfter('se', -9999, -9999)).toEqual([100, 100, 200, 150])
    expect(rectAfter('nw', 9999, 9999)).toEqual([300, 250, 200, 150])
    expect(rectAfter('nw', -9999, -9999)).toEqual([0, 0, 500, 400])
  })

  it('opens centred, on whole pixels', () => {
    const viewport = { width: 1000, height: 800 }
    expect(centeredRect({ width: 400, height: 300 }, viewport)).toEqual({
      left: 300,
      top: 250,
      width: 400,
      height: 300
    })
    expect(centeredRect({ width: 401, height: 301 }, viewport)).toMatchObject({
      left: 300,
      top: 250
    })
  })

  it('reads the width a drawing asks for from its viewBox, twenty thousand at most', () => {
    expect(naturalWidthOf('0 0 1234.6 500')).toBe(1235)
    expect(naturalWidthOf('0,0,300,200')).toBe(300)
    expect(naturalWidthOf('  0, 0, 300, 200 ')).toBe(300)
    expect(naturalWidthOf('0 0 99999 5')).toBe(20_000)
    for (const odd of [
      null,
      undefined,
      '',
      '0 0 0 5',
      '0 0 -5 5',
      '0 0 x 5',
      '0 0 300',
      '0 0 300 200 1'
    ]) {
      expect(naturalWidthOf(odd)).toBeNull()
    }
  })
})
