import { afterEach, describe, expect, it } from 'vitest'
import {
  CAPTURE_SELECTOR,
  EDITOR_SELECTOR,
  type FrameSource,
  type Page,
  STAGE_SELECTOR,
  afterFrames,
  captureRectOf,
  captureRegionOf,
  planSlices,
  hasChangedWithin,
  isTrueWithin
} from './shotSubject'

interface Box {
  left?: number
  top?: number
  width?: number
  height: number
  bottom?: number
}

const boxOf = (box: Box | null): object | null =>
  box && { ['getBoundingClientRect']: (): Box => box }

// The comparison's column with the lines drawn in it; jsdom lays nothing
// out, so every box is given.
function pageWith(column: Box | null, lineBottoms: number[] = []): Page {
  const lines = lineBottoms.map((bottom) => boxOf({ height: 19, bottom }))
  const element = column && { ...boxOf(column), querySelectorAll: (): unknown[] => lines }
  return { querySelector: (selector) => (selector === CAPTURE_SELECTOR ? element : null) }
}

const COLUMN = { left: 260.4, top: 88.6, width: 900.2, height: 640 }

describe('the part of the page a picture is taken of', () => {
  it('is the comparison’s column, in whole pixels', () => {
    expect(captureRectOf(pageWith(COLUMN, [700]))).toEqual({
      x: 260,
      y: 89,
      width: 900,
      height: 625
    })
  })

  it('ends a little under the last line drawn, where that is short of the column', () => {
    expect(captureRectOf(pageWith(COLUMN, [180, 260, 300]))?.height).toBe(225)
  })

  it('is the whole column where the lines run past it, or none are drawn', () => {
    expect(captureRectOf(pageWith(COLUMN, [2000]))?.height).toBe(640)
    expect(captureRectOf(pageWith(COLUMN, []))?.height).toBe(640)
  })

  it('does not count a line of no height as the last one', () => {
    const lines = [boxOf({ height: 0, bottom: 9000 }), boxOf({ height: 19, bottom: 300 })]
    const element = { ...boxOf(COLUMN), querySelectorAll: (): unknown[] => lines }
    expect(captureRectOf({ querySelector: () => element })?.height).toBe(225)
  })

  it('is never a sliver: a view of one line is still a picture', () => {
    expect(captureRectOf(pageWith(COLUMN, [100]))?.height).toBe(160)
  })

  it('is nothing where there is no column, or it has no width or height', () => {
    expect(captureRectOf(pageWith(null))).toBeNull()
    expect(captureRectOf(pageWith({ left: 0, top: 0, width: 0, height: 400 }))).toBeNull()
    expect(captureRectOf(pageWith({ left: 0, top: 0, width: 400, height: 0 }))).toBeNull()
  })

  it('is looked for in the document itself where no page is given', () => {
    const column = document.createElement('div')
    column.className = 'content'
    document.body.append(column)
    expect(captureRectOf()).toBeNull()
    column.remove()
  })
})

interface Staged {
  stage?: Box
  column?: Box
  boxes?: { className: string; bottom: number }[]
}

const put = (box: Box, name: string, held: string): HTMLElement => {
  const element = document.createElement('div')
  element.setAttribute(name, held)
  Object.assign(element, { ['getBoundingClientRect']: (): Box => box })
  document.body.append(element)
  return element
}

// A real tree, so the selectors are used as the strings they are.
function stagedPage({ stage, column, boxes = [] }: Staged): Document {
  const columnElement = column ? put(column, 'class', 'content') : null
  const host = stage ? put(stage, 'data-capture-stage', '') : columnElement
  for (const { className, bottom } of boxes) {
    const line = document.createElement('div')
    line.className = className
    Object.assign(line, { ['getBoundingClientRect']: (): Box => ({ height: 19, bottom }) })
    host?.append(line)
  }
  return document
}

afterEach(() => {
  document.body.replaceChildren()
})

describe('a stage put over the column for one shot', () => {
  it('is what is photographed, and the column is where there is none', () => {
    const stage = { left: 300, top: 100, width: 500, height: 400 }
    expect(captureRectOf(stagedPage({ column: COLUMN, stage }))).toMatchObject({ x: 300, y: 100 })
    document.body.replaceChildren()
    expect(captureRectOf(stagedPage({ column: COLUMN }))).toMatchObject({ x: 260, y: 89 })
    expect(STAGE_SELECTOR).toBe('[data-capture-stage]')
  })

  it('is cut to its last line of code, or to its diagram', () => {
    const code = [
      { className: 'syn-line', bottom: 180 },
      { className: 'syn-line', bottom: 300 }
    ]
    expect(captureRectOf(stagedPage({ stage: COLUMN, boxes: code }))?.height).toBe(225)
    document.body.replaceChildren()
    const figure = [{ className: 'shot-figure', bottom: 420 }]
    expect(captureRectOf(stagedPage({ stage: COLUMN, boxes: figure }))?.height).toBe(345)
  })

  it('counts the rows of a streamed view and the lines of an editor as lines', () => {
    for (const className of ['srow', 'view-line']) {
      const boxes = [{ className, bottom: 300 }]
      expect(captureRectOf(stagedPage({ column: COLUMN, boxes }))?.height).toBe(225)
      document.body.replaceChildren()
    }
  })
})

// Frames painted as fast as they are asked for, and counted.
function countedFrames(onFrame: (frame: number) => void = () => undefined): FrameSource & {
  count: () => number
} {
  let frames = 0
  return {
    requestAnimationFrame: (step): unknown => {
      frames += 1
      onFrame(frames)
      return setTimeout(step, 0)
    },
    count: () => frames
  }
}

describe('waiting on the page before a shot', () => {
  it('waits the frames asked for, and one at the least', async () => {
    const four = countedFrames()
    await afterFrames(4, four)
    const none = countedFrames()
    await afterFrames(0, none)
    expect([four.count(), none.count()]).toEqual([4, 1])
  })

  it('costs no frame where what is waited for is already so', async () => {
    const frameSource = countedFrames()
    expect(await isTrueWithin(() => true, { frameSource })).toBe(true)
    expect(frameSource.count()).toBe(0)
  })

  it('waits for the frame what is waited for comes true on', async () => {
    const held = { isReady: false }
    const frameSource = countedFrames((frame) => {
      held.isReady = frame === 9
    })
    expect(await isTrueWithin(() => held.isReady, { frameSource })).toBe(true)
    expect(frameSource.count()).toBe(9)
  })

  it('gives up when the frames run out, and says so', async () => {
    const frameSource = countedFrames()
    expect(await isTrueWithin(() => false, { frames: 5, frameSource })).toBe(false)
    expect(frameSource.count()).toBe(5)
    expect(await hasChangedWithin(() => 1, { frames: 3, frameSource: countedFrames() })).toBe(false)
  })

  it('waits for what is read to differ from what it was when asked', async () => {
    const held = { revision: 7 }
    const frameSource = countedFrames((frame) => {
      if (frame === 12) held.revision = 8
    })
    expect(await hasChangedWithin(() => held.revision, { frameSource })).toBe(true)
    expect(frameSource.count()).toBe(12)
  })

  it('waits one frame at the least for a change, even with none to give', async () => {
    const frameSource = countedFrames()
    await hasChangedWithin(() => 1, { frames: 0, frameSource })
    expect(frameSource.count()).toBe(1)
  })
})

const coveredBy = (slices: readonly { height: number }[]): number =>
  slices.reduce((covered, slice) => covered + slice.height, 0)

describe('a view taller than its pane, as shots one after another', () => {
  it('is one shot where it fits the pane', () => {
    expect(planSlices({ contentHeight: 300, viewportHeight: 640 })).toEqual({
      slices: [{ scrollTop: 0, offsetY: 0, height: 300 }],
      isTruncated: false
    })
  })

  it('is a pane at a time, the last taken where the scroll stops and kept from its bottom', () => {
    expect(planSlices({ contentHeight: 1000, viewportHeight: 400 }).slices).toEqual([
      { scrollTop: 0, offsetY: 0, height: 400 },
      { scrollTop: 400, offsetY: 0, height: 400 },
      { scrollTop: 600, offsetY: 200, height: 200 }
    ])
  })

  it('covers the view exactly, with no gap and no overlap', () => {
    for (const contentHeight of [640, 641, 1279, 1280, 1281, 5000]) {
      const { slices } = planSlices({ contentHeight, viewportHeight: 640 })
      expect(coveredBy(slices)).toBe(contentHeight)
      let reached = 0
      for (const slice of slices) {
        expect(slice.scrollTop + slice.offsetY).toBe(reached)
        expect(slice.scrollTop).toBeLessThanOrEqual(Math.max(0, contentHeight - 640))
        expect(slice.offsetY + slice.height).toBeLessThanOrEqual(640)
        reached += slice.height
      }
    }
  })

  it('never ends on a shot too short for main to take', () => {
    const { slices } = planSlices({ contentHeight: 1010, viewportHeight: 500 })
    expect(slices.map((slice) => slice.height)).toEqual([500, 478, 32])
    const exact = planSlices({ contentHeight: 1032, viewportHeight: 500 })
    expect(exact.slices.map((slice) => slice.height)).toEqual([500, 500, 32])
  })

  it('leaves a single short shot as it is', () => {
    expect(planSlices({ contentHeight: 10, viewportHeight: 500 }).slices).toEqual([
      { scrollTop: 0, offsetY: 0, height: 10 }
    ])
  })

  it('stops at the most a picture may be tall, and says it was cut', () => {
    const plan = planSlices({ contentHeight: 10_000, viewportHeight: 400, maxHeight: 1000 })
    expect([coveredBy(plan.slices), plan.isTruncated]).toEqual([1000, true])
    expect(
      planSlices({ contentHeight: 800, viewportHeight: 400, maxHeight: 800 }).isTruncated
    ).toBe(false)
  })

  it('is no shots for a view with nothing in it, or a pane with no height', () => {
    const nothing = { slices: [], isTruncated: false }
    expect(planSlices({ contentHeight: 0, viewportHeight: 400 })).toEqual(nothing)
    expect(planSlices({ contentHeight: 500, viewportHeight: 0 })).toEqual(nothing)
    expect(planSlices({ contentHeight: -1, viewportHeight: 400 })).toEqual(nothing)
  })
})

describe('part of a view, as shots', () => {
  it('starts where the part starts', () => {
    const whole = planSlices({ contentHeight: 5000, viewportHeight: 600, from: 1200 })
    expect(whole.slices[0]).toEqual({ scrollTop: 1200, offsetY: 0, height: 600 })
    const tail = planSlices({ contentHeight: 1000, viewportHeight: 400, from: 250 })
    expect([coveredBy(tail.slices), tail.slices[0]?.scrollTop]).toEqual([750, 250])
  })

  it('is exactly the part between its two ends', () => {
    expect(planSlices({ contentHeight: 5000, viewportHeight: 600, from: 1200, to: 1500 })).toEqual({
      slices: [{ scrollTop: 1200, offsetY: 0, height: 300 }],
      isTruncated: false
    })
  })

  it('reaches a part at the very end where the scroll stops, further down the pane', () => {
    const plan = planSlices({ contentHeight: 5000, viewportHeight: 600, from: 4800, to: 5000 })
    expect(plan.slices).toEqual([{ scrollTop: 4400, offsetY: 400, height: 200 }])
    const clamped = planSlices({ contentHeight: 1000, viewportHeight: 400, from: 700 })
    expect(clamped.slices).toEqual([{ scrollTop: 600, offsetY: 100, height: 300 }])
  })

  it('is cut at the view’s own ends', () => {
    const past = planSlices({ contentHeight: 1000, viewportHeight: 400, from: 900, to: 99_999 })
    expect(coveredBy(past.slices)).toBe(100)
    const before = planSlices({ contentHeight: 800, viewportHeight: 400, from: -50 })
    expect([before.slices[0]?.scrollTop, coveredBy(before.slices)]).toEqual([0, 800])
  })

  it('is cut at the most a picture may be tall, counted from its start', () => {
    const plan = planSlices({
      contentHeight: 10_000,
      viewportHeight: 400,
      from: 1000,
      maxHeight: 900
    })
    expect([coveredBy(plan.slices), plan.isTruncated]).toEqual([900, true])
  })

  it('is no shots where it starts at or past the end, or ends before it starts', () => {
    for (const part of [
      { from: 1000 },
      { from: 9999 },
      { from: 600, to: 400 },
      { from: 500, to: 500 }
    ]) {
      expect(planSlices({ contentHeight: 1000, viewportHeight: 400, ...part }).slices).toEqual([])
    }
  })
})

const columnWith = (
  pane: Box | null,
  picked: (selector: string) => boolean = () => true
): Page => ({
  querySelector: (selector) =>
    selector === CAPTURE_SELECTOR
      ? {
          ...boxOf(COLUMN),
          querySelector: (inner: string) => (picked(inner) ? boxOf(pane) : null)
        }
      : null
})

describe('the column a stitched picture is cut from', () => {
  it('is the column, and where the scrolling part starts inside it', () => {
    expect(captureRegionOf({ page: columnWith({ top: 140.7, height: 588 }) })).toEqual({
      content: { x: 260, y: 89, width: 900, height: 640 },
      editorY: 141
    })
  })

  it('is none where nothing in the column scrolls, or the column is not on screen', () => {
    expect(captureRegionOf({ page: columnWith(null) })).toBeNull()
    expect(captureRegionOf({ page: columnWith({ top: 140, height: 0 }) })).toBeNull()
    expect(captureRegionOf({ page: { querySelector: () => null } })).toBeNull()
    expect(
      captureRegionOf({ page: pageWith({ left: 0, top: 0, width: 0, height: 400 }) })
    ).toBeNull()
  })

  it('takes the box the viewer names over one it would find itself', () => {
    const viewport = boxOf({ top: 300.4, height: 420 })
    expect(captureRegionOf({ viewport, page: columnWith(null) })?.editorY).toBe(300)
  })

  it('finds the editor, and the rows of a streamed view, by one selector', () => {
    expect(EDITOR_SELECTOR).toBe('.diff-container, .stream-rows')
    const page = columnWith({ top: 150, height: 500 }, (inner) => inner === EDITOR_SELECTOR)
    expect(captureRegionOf({ page })?.editorY).toBe(150)
  })
})
