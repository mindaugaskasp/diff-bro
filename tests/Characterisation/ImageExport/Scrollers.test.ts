import { afterEach, describe, expect, it } from 'vitest'
import { createApp, h, ref } from 'vue'
import {
  type Pane,
  type Scroller,
  type Selection,
  currentScroller,
  diffScroller,
  elementScroller,
  paneScroller,
  registerScroller,
  selectedBand,
  useCaptureRegion
} from './shotSubject'

afterEach(() => {
  registerScroller(null)
  document.body.replaceChildren()
})

const linesPicked = (startLine: number, endLine: number, isEmpty = false): Selection => ({
  startLine,
  endLine,
  isEmpty
})

interface LivePane extends Pane {
  held: { selection: Selection | null; scrolledTo: number | null }
  // Picks lines the way a reader does: the pane says its selection changed.
  pick: (selection: Selection) => void
}

// A pane of twenty-pixel lines.
function paneWith(selection: Selection | null = null, scrollHeight = 4200): LivePane {
  const listeners: (() => void)[] = []
  const held: LivePane['held'] = { selection, scrolledTo: null }
  return {
    held,
    selection: () => held.selection,
    topOfLine: (line) => (line - 1) * 20,
    scrollHeight: () => scrollHeight,
    viewHeight: () => 640,
    scrollTop: () => 120,
    scrollTo: (top): void => {
      held.scrolledTo = top
    },
    onSelectionChange: (listener): void => {
      listeners.push(listener)
    },
    pick: (next): void => {
      held.selection = next
      for (const listener of listeners) listener()
    }
  }
}

const idleScroller = (): Scroller => ({
  contentHeight: () => 1,
  viewportHeight: () => 1,
  scrollTop: () => 0,
  scrollTo: (): void => undefined,
  selection: () => null,
  viewportElement: () => null
})

describe('the one viewer a camera may scroll', () => {
  it('is none before a viewer registers, and none once it is taken back', () => {
    expect(currentScroller()).toBeNull()
    registerScroller(idleScroller())
    expect(currentScroller()?.contentHeight()).toBe(1)
    registerScroller(null)
    expect(currentScroller()).toBeNull()
  })
})

describe('the lines picked in a pane, as the pixels they take', () => {
  it('run from the top of the first to the bottom of the last, picked either way', () => {
    expect(selectedBand(paneWith(linesPicked(3, 6)))).toEqual({ top: 40, bottom: 120 })
    expect(selectedBand(paneWith(linesPicked(6, 3)))).toEqual({ top: 40, bottom: 120 })
    expect(selectedBand(paneWith(linesPicked(3, 3)))).toEqual({ top: 40, bottom: 60 })
  })

  it('are none for a bare caret, a pane with nothing picked, and no pane', () => {
    expect(selectedBand(paneWith(linesPicked(3, 3, true)))).toBeNull()
    expect(selectedBand(paneWith(null))).toBeNull()
    expect(selectedBand(undefined)).toBeNull()
  })

  it('are none where the lines take no pixels', () => {
    const flat = { ...paneWith(linesPicked(3, 6)), topOfLine: (): number => 80 }
    expect(selectedBand(flat)).toBeNull()
  })
})

describe('a scroller over one pane', () => {
  it('reads and scrolls the pane, asked for anew each time', () => {
    const panes = [paneWith(null, 4200), paneWith(null, 2)]
    let shown = 0
    const scroller = paneScroller(() => panes[shown] ?? paneWith())
    expect([scroller.contentHeight(), scroller.viewportHeight(), scroller.scrollTop()]).toEqual([
      4200, 640, 120
    ])
    scroller.scrollTo(900)
    expect(panes[0]?.held.scrolledTo).toBe(900)
    shown = 1
    expect(scroller.contentHeight()).toBe(2)
  })

  it('names the pane’s own element as its box, or none where the pane has none', () => {
    const element = document.createElement('div')
    const pane = { ...paneWith(), element: (): Element => element }
    expect(paneScroller(() => pane).viewportElement()).toBe(element)
    expect(paneScroller(() => paneWith()).viewportElement()).toBeNull()
  })

  it('takes the selection of the first pane that has one, or none', () => {
    const [bare, chosen] = [paneWith(linesPicked(1, 1, true)), paneWith(linesPicked(4, 5))]
    const scroller = paneScroller(
      () => chosen,
      () => [bare, chosen]
    )
    expect(scroller.selection()).toEqual({ top: 60, bottom: 100 })
    expect(paneScroller(() => bare).selection()).toBeNull()
  })
})

function diffPanes(): { modified: LivePane; original: LivePane; scroller: Scroller } {
  const [modified, original] = [paneWith(null, 9999), paneWith(null, 4200)]
  return { modified, original, scroller: diffScroller({ modified, original }) }
}

describe('a scroller over both panes of a diff editor', () => {
  it('scrolls by the modified pane', () => {
    const { modified, scroller } = diffPanes()
    expect(scroller.contentHeight()).toBe(9999)
    scroller.scrollTo(300)
    expect(modified.held.scrolledTo).toBe(300)
  })

  it('reads the selection from the pane last picked in', () => {
    const { modified, original, scroller } = diffPanes()
    modified.pick(linesPicked(3, 6))
    expect(scroller.selection()).toEqual({ top: 40, bottom: 120 })
    original.pick(linesPicked(10, 11))
    expect(scroller.selection()).toEqual({ top: 180, bottom: 220 })
    original.pick(linesPicked(20, 21))
    expect(scroller.selection()).toEqual({ top: 380, bottom: 420 })
  })

  it('has none once the latest pick is a bare caret, whatever the other pane holds', () => {
    const { modified, original, scroller } = diffPanes()
    original.pick(linesPicked(2, 4))
    modified.pick(linesPicked(8, 8, true))
    expect(scroller.selection()).toBeNull()
  })

  it('finds a selection made before it was there, in either pane', () => {
    const { original, scroller } = diffPanes()
    original.held.selection = linesPicked(2, 3)
    expect(scroller.selection()).toEqual({ top: 20, bottom: 60 })
  })
})

interface Region {
  scrollHeight: number
  clientHeight: number
  scrollWidth: number
  clientWidth: number
  scrollTop: number
}

const regionOf = (over: Partial<Region> = {}): Region => ({
  scrollHeight: 2400,
  clientHeight: 600,
  scrollWidth: 900,
  clientWidth: 900,
  scrollTop: 0,
  ...over
})

const hiddenOf = (over: Partial<Region>): number | undefined =>
  elementScroller(() => regionOf(over)).hiddenColumns?.()

describe('a scroller over a plain scrolling element', () => {
  it('reads and scrolls the element, which is its own box', () => {
    const region = regionOf()
    const scroller = elementScroller(() => region)
    expect([scroller.contentHeight(), scroller.viewportHeight()]).toEqual([2400, 600])
    expect(scroller.viewportElement()).toBe(region)
    scroller.scrollTo(1200)
    expect([region.scrollTop, scroller.scrollTop()]).toEqual([1200, 1200])
  })

  it('has no selection: a picture of it is always the whole of it', () => {
    expect(elementScroller(() => regionOf()).selection()).toBeNull()
  })

  it('counts the whole screens of columns a picture cannot reach', () => {
    expect(hiddenOf({})).toBe(0)
    expect(hiddenOf({ scrollWidth: 2600 })).toBe(2)
    expect(hiddenOf({ scrollWidth: 901 })).toBe(1)
    expect(hiddenOf({ scrollWidth: 400 })).toBe(0)
    expect(hiddenOf({ clientWidth: 0 })).toBe(0)
  })

  it('is a view of nothing once the element is gone, and scrolls nothing', () => {
    const scroller = elementScroller(() => null)
    expect([scroller.contentHeight(), scroller.viewportHeight(), scroller.scrollTop()]).toEqual([
      0, 0, 0
    ])
    expect([scroller.viewportElement(), scroller.hiddenColumns?.()]).toEqual([null, 0])
    scroller.scrollTo(100)
    expect(scroller.scrollTop()).toBe(0)
  })
})

// A composable that needs a component around it, run in one.
function mountWith(setup: () => void): () => void {
  const app = createApp({
    setup() {
      setup()
      return (): unknown => h('div')
    }
  })
  const host = document.createElement('div')
  document.body.append(host)
  app.mount(host)
  return (): void => {
    app.unmount()
    host.remove()
  }
}

describe('a viewer’s scrolling box, offered to the camera', () => {
  it('is the one the camera scrolls for as long as the viewer is mounted', () => {
    const box = ref<Element | null>(document.createElement('div'))
    const unmount = mountWith(() => {
      useCaptureRegion(box)
    })
    expect(currentScroller()?.viewportElement()).toBe(box.value)
    box.value = null
    expect(currentScroller()?.viewportElement()).toBeNull()
    unmount()
  })

  it('hands the camera back to the viewer under it when it goes', () => {
    registerScroller({ ...idleScroller(), contentHeight: () => 77 })
    const unmount = mountWith(() => {
      useCaptureRegion(ref(document.createElement('div')))
    })
    expect(currentScroller()?.contentHeight()).toBe(0)
    unmount()
    expect(currentScroller()?.contentHeight()).toBe(77)
  })

  it('leaves the camera with no viewer where there was none before', () => {
    const unmount = mountWith(() => {
      useCaptureRegion(ref(document.createElement('div')))
    })
    unmount()
    expect(currentScroller()).toBeNull()
  })
})
