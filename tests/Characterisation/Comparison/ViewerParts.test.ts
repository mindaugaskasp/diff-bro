import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import {
  PREVIEW_HEIGHT,
  type Scroller,
  TOLERANCE_OPTIONS,
  TOLERANCE_UNIT_OPTIONS,
  diffScroller,
  mountWith,
  registerDiffScroller,
  storedPreview,
  useCaptureRegion,
  useDiffStore,
  useKeyColumns,
  usePreviewResize,
  useSpreadsheetDiff,
  useVirtualRows,
  useZoomPan
} from './viewerSubject'

// A scrolling box as the window measures it: nothing is laid out here, so
// its geometry is given, and it remembers who listens to its scroll.
interface Box {
  scrollTop: number
  clientHeight: number
  listeners: (() => void)[]
  // How each listener was added: the event, and its options.
  added: unknown[]
  addEventListener: (type: string, listener: () => void, options?: unknown) => void
  removeEventListener: (type: string, listener: () => void) => void
}

function boxOf(clientHeight = 360): Box {
  const box: Box = {
    scrollTop: 0,
    clientHeight,
    listeners: [],
    added: [],
    addEventListener: (type, listener, options): void => {
      box.listeners.push(listener)
      box.added.push([type, options])
    },
    removeEventListener: (type, listener): void => {
      if (type === 'scroll') box.listeners = box.listeners.filter((kept) => kept !== listener)
    }
  }
  return box
}

const scrollBox = async (box: Box, top: number): Promise<void> => {
  Object.assign(box, { scrollTop: top })
  for (const listener of box.listeners) listener()
  await nextTick()
}

const movePointer = (clientY: number): void => {
  window.dispatchEvent(new window.PointerEvent('pointermove', { clientY }))
}

const space = (): number => 1000

const sheet = (name: string, rows: unknown[][]): object => ({ name, rows, cells: [] })

function showGrids(left: object[], right: object[]): void {
  const store = useDiffStore()
  store.receive('left', { path: '/a.xlsx', name: 'a.xlsx', kind: 'spreadsheet', sheets: left })
  store.receive('right', { path: '/b.xlsx', name: 'b.xlsx', kind: 'spreadsheet', sheets: right })
}

const columnsFor = (left: unknown[][], right: unknown[][]): unknown[] => {
  setActivePinia(createPinia())
  showGrids([sheet('S', left)], [sheet('S', right)])
  const grid = useSpreadsheetDiff()
  return [grid.totals.value.columns, grid.isIdentical.value]
}

const totalsFor = (left: unknown[][], right: unknown[][]): unknown[] => {
  setActivePinia(createPinia())
  showGrids([sheet('S', left)], [sheet('S', right)])
  const grid = useSpreadsheetDiff()
  const { changed, added, removed } = grid.totals.value
  return [changed, added, removed, grid.isIdentical.value]
}

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  Reflect.set(window, 'api', {})
})

describe('the window of a long list, as it scrolls', () => {
  it('is sixty rows at most until there is a box to measure', async () => {
    const view = useVirtualRows(ref(null), 1000, 20)
    await nextTick()
    expect(view.value).toEqual({ start: 0, end: 60, padTop: 0, padBottom: 18_800 })
  })

  it('is measured off its box, and again each time the box scrolls', async () => {
    const box = boxOf()
    const view = useVirtualRows(ref(box), 1000, 20)
    await nextTick()
    expect(view.value).toEqual({ start: 0, end: 34, padTop: 0, padBottom: 19_320 })
    await scrollBox(box, 400)
    expect(view.value).toMatchObject({ start: 12, end: 46, padTop: 240 })
  })

  it('takes its count and its row height as a number, a getter or a ref, and follows them', async () => {
    const [count, height] = [ref(1000), ref(20)]
    const view = useVirtualRows(ref(boxOf()), count, () => height.value)
    await nextTick()
    expect(view.value.end).toBe(34)
    height.value = 40
    expect(view.value).toMatchObject({ end: 25, padBottom: 39_000 })
    count.value = 5
    await nextTick()
    expect(view.value).toEqual({ start: 0, end: 5, padTop: 0, padBottom: 0 })
  })

  it('measures again when the list is replaced, since its box has scrolled back', async () => {
    const box = boxOf()
    const count = ref(1000)
    const view = useVirtualRows(ref(box), count, 20)
    await scrollBox(box, 4000)
    expect(view.value.start).toBe(192)
    box.scrollTop = 0
    count.value = 900
    await nextTick()
    expect(view.value.start).toBe(0)
  })

  it('measures the box it is given next', async () => {
    const second = boxOf(200)
    const element = ref<Box | null>(boxOf())
    const view = useVirtualRows(element, 1000, 20)
    await nextTick()
    element.value = second
    await nextTick()
    expect([second.listeners.length, view.value.end]).toEqual([1, 26])
    await scrollBox(second, 400)
    expect(view.value.start).toBe(12)
  })

  it('measures again when its box is resized', async () => {
    const resized: (() => void)[] = []
    vi.stubGlobal('ResizeObserver', function observerOf(onResize: () => void): object {
      resized.push(onResize)
      return { observe: (): void => undefined, disconnect: (): void => undefined }
    })
    const box = boxOf()
    const view = useVirtualRows(ref(box), 1000, 20)
    await nextTick()
    box.clientHeight = 100
    for (const onResize of resized) onResize()
    expect(view.value.end).toBe(21)
    vi.unstubAllGlobals()
  })
})

describe('the window of a long list, and its box', () => {
  it('listens to the scroll of its box without holding it up, and stops when its box goes', async () => {
    const box = boxOf()
    const element = ref<Box | null>(box)
    useVirtualRows(element, 1000, 20)
    await nextTick()
    expect(box.added).toEqual([['scroll', { passive: true }]])
    element.value = null
    await nextTick()
    expect(box.listeners.length).toBeLessThanOrEqual(1)
  })

  it('stops watching the size of its box when it is unmounted', async () => {
    const watched: string[] = []
    vi.stubGlobal('ResizeObserver', function observerOf(): object {
      return {
        observe: (): void => void watched.push('observed'),
        disconnect: (): void => void watched.push('disconnected')
      }
    })
    const unmount = mountWith(() => {
      useVirtualRows(ref(boxOf()), 10, 20)
    })
    await nextTick()
    expect(watched).toEqual(['observed'])
    unmount()
    expect(watched).toEqual(['observed', 'disconnected'])
    vi.unstubAllGlobals()
  })

  it('reads a count that is not there yet as none', async () => {
    const view = useVirtualRows(ref(boxOf()), ref(undefined), ref(null))
    await nextTick()
    expect(view.value).toEqual({ start: 0, end: 0, padTop: 0, padBottom: 0 })
  })
})

describe('zoom and pan', () => {
  it('zooms by a factor between a fifth and eight times, and says it as a percentage', () => {
    const view = useZoomPan()
    view.zoom(1.5)
    expect([view.scale.value, view.percent.value]).toEqual([1.5, 150])
    view.zoom(100)
    expect(view.scale.value).toBe(8)
    view.zoom(0.0001)
    expect([view.scale.value, view.percent.value]).toEqual([0.2, 20])
  })

  it('zooms with the wheel by how far it turned, a quarter at most, and keeps the page still', () => {
    const view = useZoomPan()
    const wheel = (deltaY: number, isPinch = false): number => {
      const preventDefault = vi.fn()
      view.fit()
      view.onWheel({ deltaY, ['ctrlKey']: isPinch, preventDefault })
      expect(preventDefault).toHaveBeenCalledTimes(1)
      return view.scale.value
    }
    expect(wheel(-50)).toBeCloseTo(1.1)
    expect(wheel(50)).toBeCloseTo(1 / 1.1)
    expect(wheel(-5, true)).toBeCloseTo(1.05)
    expect(wheel(-10_000)).toBe(1.25)
    expect(wheel(10_000)).toBe(0.8)
  })

  it('pans while the pointer is down, from where it went down', () => {
    const view = useZoomPan()
    view.onMove({ clientX: 50, clientY: 50 })
    expect([view.offsetX.value, view.offsetY.value]).toEqual([0, 0])
    view.onDown({ clientX: 100, clientY: 100 })
    view.onMove({ clientX: 130, clientY: 90 })
    expect([view.offsetX.value, view.offsetY.value]).toEqual([30, -10])
    view.onUp()
    view.onMove({ clientX: 500, clientY: 500 })
    view.onDown({ clientX: 0, clientY: 0 })
    view.onMove({ clientX: 5, clientY: 5 })
    expect([view.offsetX.value, view.offsetY.value]).toEqual([35, -5])
  })

  it('draws at its own scale times the zoom of document content, where it was panned', () => {
    const view = useZoomPan()
    view.zoom(2)
    view.onDown({ clientX: 0, clientY: 0 })
    view.onMove({ clientX: 9, clientY: -3 })
    expect(view.transform.value).toBe('translate(9px, -3px) scale(calc(2 * var(--diff-zoom, 1)))')
  })

  it('fits back to its own size, where it started', () => {
    const view = useZoomPan()
    view.zoom(2)
    view.onDown({ clientX: 0, clientY: 0 })
    view.onMove({ clientX: 9, clientY: 9 })
    view.fit()
    expect([view.scale.value, view.offsetX.value, view.offsetY.value]).toEqual([1, 0, 0])
  })
})

describe('the height of the preview', () => {
  it('is the designed one until it is dragged, and the kept one after', () => {
    expect(usePreviewResize(space).height.value).toBe(PREVIEW_HEIGHT)
    localStorage.setItem('diffbro.mermaidPreview', JSON.stringify({ height: 300 }))
    expect(usePreviewResize(space).height.value).toBe(300)
  })

  it('grows as its top edge is dragged up and shrinks as it is dragged down, inside its column', () => {
    const preview = usePreviewResize(space)
    preview.start({ clientY: 600 })
    expect(preview.isResizing.value).toBe(true)
    movePointer(500)
    expect(preview.height.value).toBe(PREVIEW_HEIGHT + 100)
    movePointer(640)
    expect(preview.height.value).toBe(PREVIEW_HEIGHT - 40)
    movePointer(-5000)
    expect(preview.height.value).toBe(700)
    preview.end()
  })

  it('is kept when the pointer is let go, and no longer follows it', () => {
    const preview = usePreviewResize(space)
    preview.start({ clientY: 600 })
    movePointer(500)
    expect(storedPreview().height).toBeUndefined()
    window.dispatchEvent(new window.PointerEvent('pointerup'))
    expect([storedPreview().height, preview.isResizing.value]).toEqual([
      PREVIEW_HEIGHT + 100,
      false
    ])
    movePointer(100)
    expect(preview.height.value).toBe(PREVIEW_HEIGHT + 100)
  })

  it('keeps nothing where no drag was under way', () => {
    usePreviewResize(space).end()
    expect(storedPreview()).toEqual({})
  })

  it('goes back to the designed height, and keeps that', () => {
    const preview = usePreviewResize(space)
    preview.start({ clientY: 600 })
    movePointer(400)
    preview.end()
    preview.reset()
    expect([preview.height.value, storedPreview().height]).toEqual([PREVIEW_HEIGHT, PREVIEW_HEIGHT])
  })
})

describe('the columns that name a row', () => {
  it('are chosen for each sheet on its own, in column order', () => {
    const name = ref('One')
    const keys = useKeyColumns(() => name.value)
    keys.toggleKeyColumn(2)
    keys.toggleKeyColumn(0)
    expect(keys.activeKeyColumns.value).toEqual([0, 2])
    name.value = 'Two'
    expect(keys.activeKeyColumns.value).toEqual([])
    keys.toggleKeyColumn(1)
    expect([...keys.bySheet.value]).toEqual([
      ['One', [0, 2]],
      ['Two', [1]]
    ])
  })

  it('are dropped one at a time, and a sheet with none left is forgotten', () => {
    const keys = useKeyColumns(() => 'One')
    keys.toggleKeyColumn(1)
    keys.toggleKeyColumn(3)
    keys.toggleKeyColumn(1)
    expect(keys.activeKeyColumns.value).toEqual([3])
    keys.toggleKeyColumn(3)
    expect(keys.bySheet.value.has('One')).toBe(false)
    keys.toggleKeyColumn(4)
    keys.clearKeyColumns()
    expect(keys.bySheet.value.size).toBe(0)
  })

  it('are not chosen with no sheet to choose them for', () => {
    const keys = useKeyColumns(() => undefined)
    keys.toggleKeyColumn(1)
    keys.clearKeyColumns()
    expect([keys.bySheet.value.size, keys.activeKeyColumns.value]).toEqual([0, []])
  })

  it('hold a sheet named like something every map inherits', () => {
    const keys = useKeyColumns(() => '__proto__')
    keys.toggleKeyColumn(0)
    expect([keys.activeKeyColumns.value, [...keys.bySheet.value.keys()]]).toEqual([
      [0],
      ['__proto__']
    ])
  })

  it('are forgotten when the files change: they are held by name, and two workbooks share names', async () => {
    const files = ref(1)
    const keys = useKeyColumns(() => 'One', [(): number => files.value])
    keys.toggleKeyColumn(0)
    files.value = 2
    await nextTick()
    expect(keys.bySheet.value.size).toBe(0)
  })
})

describe('the grid comparison', () => {
  const before = [
    sheet('S', [
      ['K', 'V'],
      ['a', 100],
      ['b', 2]
    ]),
    sheet('T', [['K'], ['x']])
  ]
  const after = [
    sheet('S', [
      ['K', 'V'],
      ['a', 100.4],
      ['c', 3]
    ]),
    sheet('T', [['K'], ['x']])
  ]

  it('compares the two loaded grids sheet by sheet, and totals what differs', () => {
    showGrids(before, after)
    const grid = useSpreadsheetDiff()
    expect(grid.sheets.value.map((one) => one['name'])).toEqual(['S', 'T'])
    expect(grid.totals.value).toEqual({ changed: 1, added: 1, removed: 1, columns: 0 })
    expect([grid.isIdentical.value, grid.hasFormulas.value]).toEqual([false, false])
  })

  it('is identical where nothing differs, and has no sheet to show where nothing is loaded', () => {
    showGrids(before, before)
    expect(useSpreadsheetDiff().isIdentical.value).toBe(true)
    setActivePinia(createPinia())
    const empty = useSpreadsheetDiff()
    expect([empty.sheets.value, empty.activeSheet.value, empty.isIdentical.value]).toEqual([
      [],
      null,
      true
    ])
  })

  it('shows the sheet that was selected, and the last one where that is gone', () => {
    showGrids(before, after)
    const grid = useSpreadsheetDiff()
    expect(grid.activeSheet.value?.['name']).toBe('S')
    grid.select(1)
    expect(grid.activeSheet.value?.['name']).toBe('T')
    grid.select(5)
    grid.select(-1)
    expect(grid.active.value).toBe(1)
    grid.active.value = 9
    expect(grid.activeSheet.value?.['name']).toBe('T')
  })

  it('counts two numbers as one figure inside the tolerance chosen', () => {
    showGrids(before, after)
    const grid = useSpreadsheetDiff()
    const changedAt = (id: string): number => {
      grid.toleranceId.value = id
      return grid.totals.value.changed
    }
    expect([changedAt('exact'), changedAt('abs'), changedAt('half'), changedAt('one')]).toEqual([
      1, 1, 0, 0
    ])
    expect(grid.tolerance.value).toEqual({ pct: 1 })
  })

  it('takes a tolerance typed in, as a percentage or an amount, and none for what is no positive number', () => {
    showGrids(before, after)
    const grid = useSpreadsheetDiff()
    grid.toleranceId.value = 'custom'
    const toleranceFor = (typed: unknown, unit = 'pct'): unknown => {
      grid.customValue.value = typed
      grid.customUnit.value = unit
      return grid.tolerance.value
    }
    expect(toleranceFor(' 0.5 ')).toEqual({ pct: 0.5 })
    expect(toleranceFor('1', 'abs')).toEqual({ abs: 1 })
    expect(grid.totals.value.changed).toBe(0)
    for (const typed of ['', 'x', '0', '-1']) expect(toleranceFor(typed)).toBeNull()
    grid.toleranceId.value = 'unheard-of'
    expect(grid.tolerance.value).toBeNull()
  })

  it('pairs rows by the columns chosen to name them, for the sheet on show', () => {
    showGrids(
      [
        sheet('S', [
          ['Id', 'Name'],
          [1, 'a'],
          [2, 'b']
        ])
      ],
      [
        sheet('S', [
          ['Id', 'Name'],
          [2, 'b'],
          [1, 'z']
        ])
      ]
    )
    const grid = useSpreadsheetDiff()
    grid.toggleKeyColumn(0)
    expect(grid.activeKeyColumns.value).toEqual([0])
    expect(grid.totals.value).toMatchObject({ changed: 1, added: 0, removed: 0 })
    grid.clearKeyColumns()
    expect(grid.activeKeyColumns.value).toEqual([])
  })

  it('offers formulas only where a sheet holds one', () => {
    const formula = { name: 'S', rows: [['A'], [3]], cells: [[1, 0, { f: 'A1+1', n: 'R[-1]C+1' }]] }
    showGrids([formula], [formula])
    const grid = useSpreadsheetDiff()
    expect([grid.hasFormulas.value, grid.isShowingFormulas.value]).toEqual([true, false])
  })
})

describe('the grid comparison, in its parts', () => {
  it('offers exact, three fixed tolerances and one typed in, as a percentage or an amount', () => {
    expect(TOLERANCE_OPTIONS).toEqual([
      { id: 'exact', label: 'Exact', tolerance: null },
      { id: 'abs', label: '±0.01', tolerance: { abs: 0.01 } },
      { id: 'half', label: '±0.5%', tolerance: { pct: 0.5 } },
      { id: 'one', label: '±1%', tolerance: { pct: 1 } },
      { id: 'custom', label: 'Custom', tolerance: null }
    ])
    expect(TOLERANCE_UNIT_OPTIONS).toEqual([
      { id: 'pct', label: '%' },
      { id: 'abs', label: 'abs' }
    ])
    const grid = useSpreadsheetDiff()
    expect([
      grid.toleranceId.value,
      grid.customValue.value,
      grid.customUnit.value,
      grid.tolerance.value
    ]).toEqual(['exact', '', 'pct', null])
  })

  it('counts a column that came, and one that went, and is not identical for either', () => {
    expect(
      columnsFor(
        [
          ['A', 'B'],
          [1, 2]
        ],
        [
          ['A', 'New', 'B'],
          [1, 9, 2]
        ]
      )
    ).toEqual([1, false])
    expect(
      columnsFor(
        [
          ['A', 'Old', 'B'],
          [1, 9, 2]
        ],
        [
          ['A', 'B'],
          [1, 2]
        ]
      )
    ).toEqual([1, false])
  })

  it('is not identical for a row that only came, or only went, or only changed', () => {
    expect(totalsFor([['K'], ['a']], [['K'], ['a'], ['b']])).toEqual([0, 1, 0, false])
    expect(totalsFor([['K'], ['a'], ['b']], [['K'], ['a']])).toEqual([0, 0, 1, false])
    expect(
      totalsFor(
        [
          ['K', 'V'],
          ['a', 1]
        ],
        [
          ['K', 'V'],
          ['a', 2]
        ]
      )
    ).toEqual([1, 0, 0, false])
  })

  it('selects the first sheet and the last, and nothing past either', () => {
    showGrids(
      [sheet('S', [['K']]), sheet('T', [['K']])],
      [sheet('S', [['K']]), sheet('T', [['K']])]
    )
    const grid = useSpreadsheetDiff()
    grid.select(1)
    grid.select(2)
    expect(grid.active.value).toBe(1)
    grid.select(0)
    expect(grid.active.value).toBe(0)
  })

  it('offers formulas where any sheet holds one', () => {
    const formula = { name: 'F', rows: [['A'], [3]], cells: [[1, 0, { f: 'A1+1', n: 'R[-1]C+1' }]] }
    showGrids([formula, sheet('P', [['K']])], [formula, sheet('P', [['K']])])
    expect(useSpreadsheetDiff().hasFormulas.value).toBe(true)
  })

  it('forgets the columns that name a row when either grid is replaced', async () => {
    const rows = [['Id'], [1]]
    showGrids([sheet('S', rows)], [sheet('S', rows)])
    const grid = useSpreadsheetDiff()
    for (const side of ['left', 'right'] as const) {
      grid.toggleKeyColumn(0)
      expect(grid.activeKeyColumns.value).toEqual([0])
      useDiffStore().receive(side, {
        path: '/c.xlsx',
        name: 'c.xlsx',
        kind: 'spreadsheet',
        sheets: [sheet('S', rows)]
      })
      await nextTick()
      expect(grid.activeKeyColumns.value).toEqual([])
    }
  })
})

describe('the box a picture is taken of', () => {
  afterEach(() => {
    registerDiffScroller(null)
    document.body.innerHTML = ''
  })

  it('is the viewer on show, for as long as it is mounted', () => {
    const box = ref<Element | null>(document.createElement('div'))
    const unmount = mountWith(() => {
      useCaptureRegion(box)
    })
    expect(diffScroller()?.viewportEl()).toBe(box.value)
    box.value = null
    expect(diffScroller()?.viewportEl()).toBeNull()
    unmount()
    expect(diffScroller()).toBeNull()
  })

  it('goes back to the viewer underneath when the one over it unmounts', () => {
    const underneath: Scroller = {
      contentHeight: () => 0,
      viewportHeight: () => 0,
      scrollTop: () => 0,
      scrollTo: () => undefined,
      selection: () => null,
      viewportEl: () => null
    }
    registerDiffScroller(underneath)
    const unmount = mountWith(() => {
      useCaptureRegion(ref(document.createElement('div')))
    })
    expect(diffScroller()).not.toBe(underneath)
    unmount()
    expect(diffScroller()).toBe(underneath)
  })
})
